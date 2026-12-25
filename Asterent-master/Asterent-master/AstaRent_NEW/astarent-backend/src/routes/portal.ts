import { Router, RequestHandler, Response } from 'express'
import { AuthRequest, authenticate, requireRole } from '../middleware/auth'
import pool from '../config/database'
import { sendSuccess, sendError } from '../utils/response'
const router = Router()
const route =
  (fn: (req: AuthRequest, res: Response) => Promise<unknown>): RequestHandler =>
  (req, res, next) => {
    fn(req, res).catch(next)
  }
router.use(authenticate)
router.get(
  '/',
  route(async (req, res) => {
    const id = req.userId
    const { rows: events } = await pool.query(
      `SELECT e.created_at,e.to_status,e.booking_id,l.title
 FROM booking_events e JOIN bookings b ON b.id=e.booking_id JOIN listings l ON l.id=b.listing_id
 WHERE $1 IN (b.tenant_id,b.landlord_id) AND e.from_status IS DISTINCT FROM e.to_status
 ORDER BY e.created_at DESC LIMIT 30`,
      [id],
    )
    const {
      rows: [{ unread }],
    } = await pool.query(
      `SELECT count(*)::int AS unread FROM messages m JOIN chats c ON c.id=m.chat_id
 WHERE $1 IN (c.tenant_id,c.landlord_id) AND m.sender_id<>$1 AND NOT m.is_read`,
      [id],
    )
    const {
      rows: [account],
    } = await pool.query('SELECT verified_at,verification_requested FROM users WHERE id=$1', [id])
    const { rows: stats } = await pool.query(
      `SELECT l.title,l.id,l.views_count,l.hidden_at,count(b.id)::int AS stays,
 COALESCE(sum(b.total_price),0) AS revenue,COALESCE(sum(b.end_date-b.start_date),0) AS nights
 FROM listings l LEFT JOIN bookings b ON b.listing_id=l.id AND b.status='completed'
 WHERE l.landlord_id=$1 GROUP BY l.id ORDER BY l.created_at DESC`,
      [id],
    )
    return sendSuccess(res, { events, unread, stats, account })
  }),
)
router.post(
  '/verification',
  requireRole('landlord'),
  route(async (req, res) => {
    await pool.query(
      'UPDATE users SET verification_requested=NOW() WHERE id=$1 AND verified_at IS NULL AND verification_requested IS NULL',
      [req.userId],
    )
    return sendSuccess(res, true)
  }),
)
router.post(
  '/reports',
  route(async (req, res) => {
    const reason = String(req.body.reason || '').trim()
    if (reason.length < 5 || reason.length > 1000)
      return sendError(res, 'Укажите причину от 5 до 1000 знаков')
    const r = await pool.query(
      `INSERT INTO listing_reports(reporter,listing_id,reason)
 SELECT $1,id,$3 FROM listings WHERE id=$2 AND landlord_id<>$1 AND hidden_at IS NULL ON CONFLICT DO NOTHING RETURNING id`,
      [req.userId, req.body.id, reason],
    )
    return r.rows.length
      ? sendSuccess(res, true)
      : sendError(res, 'Жалоба уже подана или объявление недоступно', 409)
  }),
)
router.use(requireRole('moderator'))
router.get(
  '/admin',
  route(async (_, res) => {
    const { rows: owners } = await pool.query(
      "SELECT id,name,verified_at,verification_requested FROM users WHERE role='landlord' ORDER BY verification_requested DESC NULLS LAST,name",
    )
    const { rows: reports } = await pool.query(
      'SELECT r.id,r.reason,l.title,l.id AS listing_id FROM listing_reports r JOIN listings l ON l.id=r.listing_id WHERE closed_at IS NULL ORDER BY r.created_at',
    )
    const { rows: ads } = await pool.query(
      'SELECT l.id,l.title,l.hidden_at,u.name FROM listings l JOIN users u ON u.id=l.landlord_id ORDER BY l.created_at DESC',
    )
    const { rows: log } = await pool.query(
      'SELECT u.name,m.action,m.subject,m.created_at FROM moderation_log m LEFT JOIN users u ON u.id=m.actor ORDER BY m.created_at DESC LIMIT 50',
    )
    return sendSuccess(res, { owners, reports, ads, log })
  }),
)
const actions: Record<string, string> = {
  verify:
    "UPDATE users SET verified_at=NOW(),verification_requested=NULL WHERE role='landlord' AND verification_requested IS NOT NULL AND id=$1",
  revoke: "UPDATE users SET verified_at=NULL,verification_requested=NULL WHERE role='landlord' AND id=$1",
  hide: 'UPDATE listings SET hidden_at=NOW() WHERE id=$1',
  restore: 'UPDATE listings SET hidden_at=NULL WHERE id=$1',
  close: 'UPDATE listing_reports SET closed_at=NOW() WHERE id=$1 AND closed_at IS NULL',
}
router.post(
  '/admin',
  route(async (req, res) => {
    const { action, id } = req.body
    if (typeof action !== 'string' || !Object.prototype.hasOwnProperty.call(actions, action))
      return sendError(res, 'Неизвестное действие')
    const result = await pool.query(
      `WITH changed AS (${actions[action]} RETURNING id)
 INSERT INTO moderation_log(subject,actor,action) SELECT id,$2,$3 FROM changed RETURNING id`,
      [id, req.userId, action],
    )
    return result.rows.length ? sendSuccess(res, true) : sendError(res, 'Запись уже изменилась', 409)
  }),
)
export default router
