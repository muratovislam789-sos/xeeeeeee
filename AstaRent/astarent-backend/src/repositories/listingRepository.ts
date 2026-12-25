import { matchesPlace, resolvePlace } from '../services/addresses'
import pool from '../config/database'

const stripComplex = (q: string) =>
  q.trim().replace(/^(?:жк|тк|complex|жилой комплекс|тұрғын үй кешені)\s+/iu, '')
function searchPattern(q: string) {
  return (
    '%' +
    stripComplex(q)
      .replace(/[%_\\]/g, ' ')
      .split(/[ ,«»"–—-]+/)
      .filter(Boolean)
      .join('%') +
    '%'
  )
}
export const listingRepository = {
  async suggestComplexes(q: string) {
    if (q.trim().length < 2 || q.length > 160) return []
    const { rows } = await pool.query(
      'SELECT DISTINCT complex_name FROM listings WHERE hidden_at IS NULL AND complex_name IS NOT NULL AND complex_name ILIKE $1 ORDER BY complex_name LIMIT 5',
      [searchPattern(q)],
    )
    return rows.map((row) => ({ kind: 'complex', address: row.complex_name }))
  },
  async findAll(filters: any = {}, userId?: string) {
    const conditions: string[] = ['l.hidden_at IS NULL']
    const values: any[] = []
    let i = 1

    const query = typeof filters.search === 'string' ? filters.search.trim().slice(0, 160) : ''
    const complexQuery = query !== stripComplex(query)
    const matched = query && !complexQuery ? resolvePlace(query) : undefined
    // Bare names like Есиль can also be district or title searches.
    const place =
      matched?.kind === 'house' || (matched && String(filters.search).includes(',')) ? matched : undefined
    const box = filters.bbox ? String(filters.bbox).split(',').map(Number) : []
    const inArea = box.length === 4 && box.every(Number.isFinite)
    // One lookup for legacy text-only addresses, before counting and pagination.
    if (place || inArea) {
      const { rows } = await pool.query(
        'SELECT id,address,latitude FROM listings WHERE hidden_at IS NULL' +
          (place ? '' : ' AND latitude IS NULL'),
      )
      if (place) {
        const matching = rows.filter((r) => matchesPlace(r.address, place, r.latitude)).map((r) => r.id)
        conditions.push('l.id=ANY($' + i++ + '::uuid[])')
        values.push(matching)
      }
      if (inArea) {
        const inside = rows
          .filter((r) => {
            if (r.latitude != null) return false
            const p = resolvePlace(r.address, true)
            return (
              p &&
              p.longitude >= box[0] &&
              p.longitude <= box[2] &&
              p.latitude >= box[1] &&
              p.latitude <= box[3]
            )
          })
          .map((r) => r.id)
        conditions.push(
          `((l.longitude BETWEEN $${i} AND $${i + 2} AND l.latitude BETWEEN $${i + 1} AND $${i + 3}) OR (l.latitude IS NULL AND l.id=ANY($${i + 4}::uuid[])))`,
        )
        values.push(...box, inside)
        i += 5
      }
    }
    if (query && !place) {
      conditions.push(
        `(l.title ILIKE $${i} OR l.description ILIKE $${i} OR l.address ILIKE $${i} OR l.district ILIKE $${i} OR l.complex_name ILIKE $${i})`,
      )
      values.push(searchPattern(query))
      i++
    }
    if (filters.startDate && filters.endDate) {
      conditions.push(`NOT EXISTS (SELECT 1 FROM listing_calendar_entries c
        WHERE c.listing_id=l.id AND c.status IN ('active','confirmed')
        AND (c.kind <> 'hold' OR c.hold_expires_at > NOW())
        AND c.start_date < $${i + 1}::date AND c.end_date > $${i}::date)`)
      values.push(filters.startDate, filters.endDate)
      i += 2
    }
    if (filters.district) {
      conditions.push(`l.district = $${i}`)
      values.push(filters.district)
      i++
    }
    if (filters.rooms) {
      conditions.push(`l.rooms = $${i}`)
      values.push(filters.rooms)
      i++
    }
    if (filters.priceMin) {
      conditions.push(`l.price >= $${i}`)
      values.push(Number(filters.priceMin))
      i++
    }
    if (filters.priceMax) {
      conditions.push(`l.price <= $${i}`)
      values.push(Number(filters.priceMax))
      i++
    }
    for (const key of ['wifi', 'furniture', 'washer', 'fridge', 'ac', 'balcony', 'parking']) {
      if (filters[key] === 'true' || filters[key] === true) {
        conditions.push(`l.amenities->>$${i++}::text = 'true'`)
        values.push(key)
      }
    }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''

    // Сортировка по рейтингу учитывает средний рейтинг арендодателя (через LEFT JOIN на reviews).
    // Объявления арендодателей без отзывов уходят в конец (COALESCE с 0).
    const sortMap: any = {
      price_asc: 'l.price ASC',
      price_desc: 'l.price DESC',
      newest: 'l.created_at DESC',
      rating: 'avg_landlord_rating DESC NULLS LAST, l.created_at DESC',
    }
    const orderBy = Object.prototype.hasOwnProperty.call(sortMap, filters.sortBy)
      ? sortMap[filters.sortBy]
      : sortMap.newest

    const limit = Math.min(Math.max(Math.floor(Number(filters.limit)) || 12, 1), 50)
    const page = Math.min(Math.max(Math.floor(Number(filters.page)) || 1, 1), 1000000)
    const offset = (page - 1) * limit

    const favJoin = userId
      ? `LEFT JOIN favorites f ON f.listing_id = l.id AND f.user_id = $${values.length + 1}`
      : ''
    const favSelect = userId
      ? ', CASE WHEN f.user_id IS NOT NULL THEN true ELSE false END as is_favorited'
      : ''

    const countRes = await pool.query(`SELECT COUNT(*) FROM listings l ${where}`, values)
    const total = Number(countRes.rows[0].count)

    const res = await pool.query(
      `
      SELECT l.*, u.id as landlord_id, u.verified_at as verified_at, u.name as landlord_name, u.email as landlord_email, u.phone as landlord_phone, u.avatar as landlord_avatar, u.role as landlord_role ${favSelect},
        COALESCE(rv.avg_rating, 0) as avg_landlord_rating, COALESCE(rv.review_count, 0) as landlord_review_count
      FROM listings l
      JOIN users u ON u.id = l.landlord_id
      ${favJoin}
      LEFT JOIN (
        SELECT landlord_id, AVG(rating) as avg_rating, COUNT(*) as review_count
        FROM published_stays GROUP BY landlord_id
      ) rv ON rv.landlord_id = l.landlord_id
      ${where}
      ORDER BY ${orderBy},l.id
      LIMIT ${limit} OFFSET ${offset}
    `,
      userId ? [...values, userId] : values,
    )

    const listings = res.rows.map(formatListing)
    const counts =
      filters.limit == 6
        ? await pool.query(
            'SELECT district, COUNT(*)::int AS n FROM listings WHERE hidden_at IS NULL GROUP BY district',
          )
        : null
    return {
      listings,
      place,
      districtCounts: counts && Object.fromEntries(counts.rows.map((r) => [r.district, r.n])),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    }
  },

  async findById(id: string, userId?: string) {
    const favSelect = userId
      ? `, CASE WHEN f.user_id IS NOT NULL THEN true ELSE false END as is_favorited`
      : ', false as is_favorited'
    const favJoin = userId ? `LEFT JOIN favorites f ON f.listing_id = l.id AND f.user_id = $2` : ''
    const { rows } = await pool.query(
      `
      SELECT l.*, u.id as landlord_id, u.verified_at as verified_at, u.name as landlord_name, u.email as landlord_email, u.phone as landlord_phone, u.avatar as landlord_avatar, u.role as landlord_role ${favSelect},
        COALESCE(rv.avg_rating, 0) as avg_landlord_rating, COALESCE(rv.review_count, 0) as landlord_review_count
      FROM listings l JOIN users u ON u.id = l.landlord_id ${favJoin}
      LEFT JOIN (
        SELECT landlord_id, AVG(rating) as avg_rating, COUNT(*) as review_count
        FROM published_stays GROUP BY landlord_id
      ) rv ON rv.landlord_id = l.landlord_id
      WHERE l.id = $1 AND (l.hidden_at IS NULL OR l.landlord_id=$2)
    `,
      [id, userId || null],
    )
    if (!rows[0]) return null
    if (rows[0].landlord_id !== userId)
      await pool.query('UPDATE listings SET views_count = views_count + 1 WHERE id = $1', [id])
    return formatListing(rows[0])
  },

  async findByLandlord(landlordId: string) {
    const { rows } = await pool.query(
      'SELECT l.*, u.id as landlord_id, u.verified_at as verified_at, u.name as landlord_name, u.email as landlord_email, u.role as landlord_role FROM listings l JOIN users u ON u.id = l.landlord_id WHERE l.landlord_id = $1 ORDER BY l.created_at DESC',
      [landlordId],
    )
    return rows.map(formatListing)
  },

  async create(landlordId: string, data: any, photos: string[]) {
    const amenities = typeof data.amenities === 'string' ? JSON.parse(data.amenities) : data.amenities
    const { rows } = await pool.query(
      `INSERT INTO listings (title, description, price, deposit_amount, district, address, rooms, floor, total_floors, area, amenities, photos, landlord_id, latitude, longitude, complex_name)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
      [
        data.title,
        data.description,
        Number(data.price),
        Math.max(0, Number(data.depositAmount) || 0),
        data.district,
        data.address,
        data.rooms,
        Number(data.floor),
        Number(data.totalFloors),
        Number(data.area),
        JSON.stringify(amenities),
        photos,
        landlordId,
        data.latitude,
        data.longitude,
        data.complexName || null,
      ],
    )
    return rows[0]
  },

  async update(id: string, data: any, newPhotos?: string[]) {
    const amenities = data.amenities
      ? typeof data.amenities === 'string'
        ? JSON.parse(data.amenities)
        : data.amenities
      : undefined
    const photos = newPhotos
    const values: any[] = [
      data.title,
      data.description,
      Number(data.price),
      data.district,
      data.address,
      data.rooms,
      Number(data.floor),
      Number(data.totalFloors),
      Number(data.area),
    ]
    const sets = [
      'title',
      'description',
      'price',
      'district',
      'address',
      'rooms',
      'floor',
      'total_floors',
      'area',
    ].map((column, index) => `${column}=$${index + 1}`)
    if (data.complexName !== undefined) {
      values.push(data.complexName)
      sets.push('complex_name=$' + values.length)
    }
    if (data.depositAmount !== undefined && data.depositAmount !== '') {
      values.push(Math.max(0, Number(data.depositAmount) || 0))
      sets.push(`deposit_amount=$${values.length}`)
    }
    if (data.latitude !== undefined) {
      values.push(data.latitude, data.longitude)
      sets.push(`latitude=$${values.length - 1}`, `longitude=$${values.length}`)
    }
    if (amenities) {
      values.push(JSON.stringify(amenities))
      sets.push(`amenities=$${values.length}`)
    }
    if (photos) {
      values.push(photos)
      sets.push(`photos=$${values.length}`)
    }
    values.push(id)
    const { rows } = await pool.query(
      `UPDATE listings SET ${sets.join(', ')}, updated_at=NOW() WHERE id=$${values.length} RETURNING *`,
      values,
    )
    return rows[0]
  },

  async delete(id: string) {
    await pool.query('DELETE FROM listings WHERE id = $1', [id])
  },

  async findFavorites(userId: string) {
    const { rows } = await pool.query(
      `SELECT l.*, u.id as landlord_id, u.verified_at as verified_at, u.name as landlord_name, u.email as landlord_email, u.role as landlord_role, true as is_favorited
       FROM listings l JOIN users u ON u.id = l.landlord_id JOIN favorites f ON f.listing_id = l.id WHERE f.user_id = $1 AND l.hidden_at IS NULL`,
      [userId],
    )
    return rows.map(formatListing)
  },

  async toggleFavorite(userId: string, listingId: string): Promise<boolean> {
    const { rows } = await pool.query('SELECT 1 FROM favorites WHERE user_id=$1 AND listing_id=$2', [
      userId,
      listingId,
    ])
    if (rows.length > 0) {
      await pool.query('DELETE FROM favorites WHERE user_id=$1 AND listing_id=$2', [userId, listingId])
      return false
    } else {
      await pool.query('INSERT INTO favorites (user_id, listing_id) VALUES ($1,$2)', [userId, listingId])
      return true
    }
  },
}

function formatListing(row: any) {
  const inferred = row.latitude == null && row.longitude == null ? resolvePlace(row.address, true) : undefined
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    hidden: !!row.hidden_at,
    latitude: row.latitude ?? inferred?.latitude ?? null,
    longitude: row.longitude ?? inferred?.longitude ?? null,
    mapAddress: inferred ? inferred.address + ', ' + inferred.city : undefined,
    addressCity: inferred?.city,
    price: Number(row.price),
    district: row.district,
    address: row.address,
    complexName: row.complex_name || undefined,
    rooms: row.rooms,
    floor: Number(row.floor),
    totalFloors: Number(row.total_floors),
    area: Number(row.area),
    depositAmount: Number(row.deposit_amount) || 0,
    amenities: row.amenities || {},
    photos: row.photos || [],
    viewsCount: Number(row.views_count),
    isFavorited: row.is_favorited || false,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    landlord: {
      verified: !!row.verified_at,
      id: row.landlord_id,
      name: row.landlord_name,
      email: row.landlord_email,
      phone: row.landlord_phone,
      avatar: row.landlord_avatar,
      role: row.landlord_role,
      averageRating:
        row.avg_landlord_rating !== undefined
          ? Number(parseFloat(row.avg_landlord_rating).toFixed(1))
          : undefined,
      reviewCount: row.landlord_review_count !== undefined ? Number(row.landlord_review_count) : undefined,
    },
  }
}
