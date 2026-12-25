import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'

type House = [string, number, number]
type Group = [string, string, string[], House[]]
type Street = { city: string; label: string; keys: string[]; houses: House[] }
export type Place = {
  city: string
  address: string
  kind: 'house' | 'street'
  latitude: number
  longitude: number
}
const chars: Record<string, string> = {
  қ: 'к',
  ғ: 'г',
  ә: 'а',
  ң: 'н',
  ұ: 'у',
  ү: 'у',
  ө: 'о',
  і: 'и',
  ё: 'е',
}
function key(text: string) {
  return text
    .toLowerCase()
    .replace(/[қғәңұүөіё]/g, (c) => chars[c])
    .replace(/п[р]?-т/g, 'проспект')
    .split(/[^a-zа-я0-9]+/)
    .filter(
      (w) =>
        ![
          'ул',
          'улица',
          'кошеси',
          'пр',
          'просп',
          'проспект',
          'дангылы',
          'дом',
          'д',
          'г',
          'город',
          'казахстан',
        ].includes(w),
    )
    .join('')
    .replace(/^сисинхая$/, 'сисинхай')
}
const noKey = (s: string) => s.toLowerCase().replace(/\s/g, '')
function parse(input: string) {
  let q = String(input || '')
    .slice(0, 160)
    .trim()
    .toLowerCase()
    .replace(/^(?:казахстан[,\s]+)?(?:г\.?\s+|город\s+)?/, '')
  const city = q.match(/^(астана|алматы)[,\s]+|[,\s]+(?:г\.?\s+)?(астана|алматы)$/)
  if (city) q = q.replace(city[0], '').trim()
  const num = q.match(
    /(?:[,\s№]+|^)(?:(?:д\.?|дом)\s*)?(\d+(?:\s*\/\s*\d+)?(?:\s*[а-яa-z])?(?:\s+(?:блок|корпус|стр\.?)\s*\d+[а-яa-z]?)?)$/i,
  )
  const name = (num ? q.slice(0, num.index) : q).trim()
  return { city: city?.[1] || city?.[2], name, street: key(name), no: num ? noKey(num[1]) : '' }
}

export const dataPath = resolve(__dirname, '../../data/addresses.json.gz')
let streets: Street[] | undefined
const exact = new Map<string, Street[]>()
function index() {
  if (!streets) {
    const rows: Group[] = JSON.parse(gunzipSync(readFileSync(dataPath)).toString())
    streets = rows.map(([city, label, aliases, houses]) => {
      const keys = [...new Set([label, ...aliases].map(key).filter(Boolean))]
      const street = { city, label, keys, houses }
      for (const k of keys) {
        if (!exact.has(k)) exact.set(k, [])
        exact.get(k)!.push(street)
      }
      return street
    })
  }
  return streets
}

function place(s: Street, h?: House): Place {
  const [, latitude, longitude] = h || s.houses[Math.floor(s.houses.length / 2)]
  return {
    city: s.city,
    address: s.label + (h ? ', ' + h[0] : ''),
    kind: h ? 'house' : 'street',
    latitude,
    longitude,
  }
}

// Use an unambiguous full match for stored listings. Never use the nearest
// house number or the centre of a street as the location of an apartment.
export function resolvePlace(input: string, houseOnly = false): Place | undefined {
  const q = parse(input)
  if (!q.street || (houseOnly && !q.no)) return
  index()
  const hits: Place[] = []
  for (const street of exact.get(q.street) || []) {
    if (q.city && street.city.toLowerCase() !== q.city) continue
    if (!q.no) hits.push(place(street))
    else {
      const house = street.houses.find((h) => noKey(h[0]) === q.no)
      if (house) hits.push(place(street, house))
    }
  }
  if (hits.length === 1) return hits[0]
  if (!q.city) return
  const precise = hits.filter((h) => parse(h.address).name === q.name)
  if (precise.length === 1) return precise[0]
}

export function searchPlaces(input: string) {
  const q = parse(input)
  if ((q.street.length < 2 && !q.no) || !q.street) return []
  const matches: Array<{ s: Street; score: number }> = []
  for (const s of index()) {
    if (q.city && s.city.toLowerCase() !== q.city) continue
    const offset = Math.min(
      ...s.keys.map((k) => (k === q.street ? 0 : k.startsWith(q.street) ? 1 : k.includes(q.street) ? 2 : 3)),
    )
    if (offset < 3) matches.push({ s, score: offset * 10 + (s.city === 'Астана' ? 0 : 1) })
  }
  matches.sort((a, b) => a.score - b.score || b.s.houses.length - a.s.houses.length)
  const out: Place[] = []
  for (const { s } of matches) {
    if (!q.no) out.push(place(s))
    else {
      const h = s.houses.find((h) => noKey(h[0]) === q.no)
      if (h) out.push(place(s, h))
    }
    if (out.length === 7) return out
  }
  for (const { s } of matches) {
    for (const h of s.houses) {
      const number = noKey(h[0])
      if (number.startsWith(q.no) && number !== q.no) out.push(place(s, h))
      if (out.length === 7) return out
    }
  }
  return out
}

// Legacy rows may use different punctuation, case, or a Kazakh street name.
export function matchesPlace(address: string, desired: Place, latitude?: number) {
  const q = parse(address),
    target = parse(desired.address)
  if (!q.street || (desired.kind === 'house' && q.no !== target.no)) return false
  if (q.city && q.city !== desired.city.toLowerCase()) return false
  if (!q.city && latitude != null && (latitude > 48 ? 'Астана' : 'Алматы') !== desired.city) return false
  if (!q.city && latitude == null) {
    const existing = resolvePlace(address)
    if (!existing || existing.city !== desired.city) return false
  }
  return (exact.get(target.street) || []).some(
    (street) => street.city === desired.city && street.keys.includes(q.street),
  )
}
