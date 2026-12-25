import { tr, locale } from '@/i18n'
import { useState, useEffect, useCallback } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Home, Search, Heart, MessageCircle, UserRound, Bell } from 'lucide-react'
import { api } from '@/api'
import { useAuthStore } from '@/store/authStore'
const labels: Record<string, string> = {
  pending: 'Новый запрос',
  held: 'Бронь подтверждена',
  active: 'Гости заехали',
  checked_out: 'Гости выехали',
  cancelled: 'Отмена',
  completed: 'Проживание завершено',
  disputed: 'Спор',
  verify: 'Проверка подтверждена',
  revoke: 'Проверка снята',
  hide: 'Скрыто',
  restore: 'Восстановлено',
  close: 'Жалоба закрыта',
}
export function BottomNav() {
  const { isAuthenticated } = useAuthStore()
  const links = [
    ['/', tr('Главная'), Home],
    ['/listings', tr('Поиск'), Search],
    ['/favorites', tr('Избранное'), Heart],
    ['/chats', tr('Чаты'), MessageCircle],
    [isAuthenticated ? '/profile' : '/login', isAuthenticated ? tr('Профиль') : tr('Войти'), UserRound],
  ] as const
  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t z-40 flex pt-2 pb-[max(8px,env(safe-area-inset-bottom))]">
      {links.map(([path, label, Icon]) => (
        <NavLink
          key={path}
          end
          to={path}
          className={({ isActive }) =>
            'flex flex-1 flex-col items-center gap-1 text-[10px] ' +
            (isActive ? 'text-primary-600 font-bold' : 'text-slate-600')
          }
        >
          <Icon size={19} />
          {label}
        </NavLink>
      ))}
    </nav>
  )
}
export function Report({ id }: { id: string }) {
  const [open, set] = useState(false),
    [reason, change] = useState(''),
    [msg, message] = useState('')
  return (
    <div className="mt-4 text-sm">
      <button onClick={() => set(!open)} className="text-slate-600 underline">
        {tr('Пожаловаться на объявление')}
      </button>
      {open && (
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            try {
              await api.post('/portal/reports', { id, reason })
              message(tr('Жалоба передана модератору'))
              set(false)
            } catch (e: any) {
              message(e.response?.data?.error || tr('Не удалось отправить'))
            }
          }}
        >
          <textarea
            required
            minLength={5}
            maxLength={1000}
            className="input-default my-3"
            placeholder={tr('Что не так с объявлением?')}
            value={reason}
            onChange={(e) => change(e.target.value)}
          />
          <button className="btn-primary">{tr('Отправить жалобу')}</button>
        </form>
      )}
      <p role="status">{msg}</p>
    </div>
  )
}
export default function Portal() {
  const user = useAuthStore((s) => s.user)
  const mod = user?.role === 'moderator'
  const [data, set] = useState<any>(null),
    [error, fail] = useState(''),
    [busy, lock] = useState(false)
  const url = mod ? '/portal/admin' : '/portal'
  const load = useCallback(async () => {
    try {
      set((await api.get(url)).data.data)
      fail('')
    } catch {
      fail(tr('Не удалось обновить данные'))
    }
  }, [url])
  useEffect(() => {
    load()
    const timer = setInterval(load, 60000)
    return () => clearInterval(timer)
  }, [load])
  async function act(action: string, id?: string) {
    if (
      busy ||
      !confirm(
        action === 'request'
          ? tr('Отправить заявку на ручную проверку?')
          : tr('Подтвердить действие? Изменение сохранится в журнале.'),
      )
    )
      return
    lock(true)
    try {
      await api.post(action === 'request' ? '/portal/verification' : url, { action, id })
      await load()
    } catch (e: any) {
      fail(e.response?.data?.error || tr('Действие не выполнено'))
    } finally {
      lock(false)
    }
  }
  const button = (name: string, action: string, id?: string) => (
    <button disabled={busy} className="btn-text ml-2" onClick={() => act(action, id)}>
      {name}
    </button>
  )
  const row = 'flex flex-wrap items-center justify-between gap-3 py-3 border-b last:border-0'
  return (
    <div className="max-w-4xl mx-auto p-4 space-y-5 text-sm">
      <h1 className="text-2xl font-bold">{mod ? tr('Панель модератора') : tr('Уведомления и статистика')}</h1>
      {error && (
        <p role="alert">
          {error} <button onClick={load}>{tr('Повторить')}</button>
        </p>
      )}
      {!data && !error && <p>{tr('Загрузка…')}</p>}
      {data && mod && (
        <>
          <Link to="/bookings" className="btn-text">
            {tr('Перейти к спорам по бронированиям →')}
          </Link>
          <section className="card p-5">
            <h2 className="font-bold">
              {tr('Жалобы ·')} {data.reports.length}
            </h2>
            {data.reports.map((r) => (
              <div key={r.id} className={row}>
                <Link to={'/listings/' + r.listing_id}>{r.title} ↗</Link>
                <p className="break-all">{r.reason}</p>
                <div>
                  {button(tr('Скрыть жильё'), 'hide', r.listing_id)}
                  {button(tr('Закрыть'), 'close', r.id)}
                </div>
              </div>
            ))}
          </section>
          <section className="card p-5">
            <h2 className="font-bold">
              {tr('Арендодатели ·')} {data.owners.length}
            </h2>
            <p>{tr('Подтверждайте заявку только после независимой проверки владельца.')}</p>
            {data.owners.map((u) => (
              <div key={u.id} className={row}>
                <span>
                  {u.name} · {u.id.slice(0, 8)}
                </span>
                {u.verified_at ? (
                  button(tr('Снять отметку'), 'revoke', u.id)
                ) : u.verification_requested ? (
                  <div>
                    {button(tr('Подтвердить'), 'verify', u.id)}
                    {button(tr('Отклонить'), 'revoke', u.id)}
                  </div>
                ) : (
                  tr('Нет заявки')
                )}
              </div>
            ))}
          </section>
          <section className="card p-5">
            <h2 className="font-bold">
              {tr('Объявления ·')} {data.ads.length}
            </h2>
            {data.ads.map((l) => (
              <div className={row} key={l.id}>
                <span>
                  {l.name} · {l.hidden_at ? l.title : <Link to={'/listings/' + l.id}>{l.title} ↗</Link>}
                </span>
                {l.hidden_at ? button(tr('Вернуть'), 'restore', l.id) : button(tr('Скрыть'), 'hide', l.id)}
              </div>
            ))}
          </section>
          <section className="card p-5">
            <h2 className="font-bold">{tr('Журнал модерации')}</h2>
            {data.log.map((e, i) => (
              <p key={i} className={row}>
                {new Date(e.created_at).toLocaleString(locale())} · {e.name} · {tr(labels[e.action])} ·{' '}
                {e.subject.slice(0, 8)}
              </p>
            ))}
          </section>
        </>
      )}
      {data && !mod && (
        <>
          <section className="card p-5">
            <Link to="/chats" className="btn-text">
              {tr('Непрочитанные сообщения ·')} {data.unread} →
            </Link>
            <h2 className="mt-4 font-bold">{tr('Изменения бронирований')}</h2>
            {!data.events.length && <p className="mt-2">{tr('Пока нет событий')}</p>}
            {data.events.map((e, i) => (
              <Link key={i} className={row} to={'/bookings/' + e.booking_id}>
                <span>
                  {tr(labels[e.to_status])} · {e.title}
                </span>
                <time>{new Date(e.created_at).toLocaleString(locale())}</time>
              </Link>
            ))}
          </section>
          {user?.role === 'landlord' && (
            <>
              <section className="card p-5">
                {tr('Проверка владельца ·')}{' '}
                {data.account.verified_at
                  ? tr('Подтверждено')
                  : data.account.verification_requested
                    ? tr('Заявка на рассмотрении')
                    : button(tr('Отправить заявку'), 'request')}
              </section>
              <section className="card p-5">
                <h2 className="font-bold">{tr('Статистика за всё время')}</h2>
                <p>
                  {tr('Суммы по завершённым проживаниям без залогов. Фактические платежи не отслеживаются.')}
                </p>
                {data.stats.map((l) => (
                  <div key={l.id} className={row}>
                    <b>
                      {l.title} {l.hidden_at ? tr('· Скрыто') : ''}
                    </b>
                    <span>
                      {tr('Просмотры ·')} {l.views_count} {tr('/ Брони ·')} {l.stays} {tr('/ Ночи ·')}{' '}
                      {l.nights}
                    </span>
                    <b>{Number(l.revenue).toLocaleString(locale())} ₸</b>
                  </div>
                ))}
              </section>
            </>
          )}
        </>
      )}
    </div>
  )
}
