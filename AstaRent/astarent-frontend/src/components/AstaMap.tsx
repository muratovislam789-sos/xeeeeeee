import { tr, locale } from '@/i18n'
import { createPortal } from 'react-dom'
import { useEffect, useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { divIcon, type Map as LeafletMap } from 'leaflet'
import { ListingImage } from './listings/ListingPhotos'
import type { AddressPlace } from '@/types'
import {
  Marker,
  Tooltip,
  CircleMarker,
  MapContainer,
  Popup,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import 'leaflet/dist/leaflet.css'

export type MapListing = {
  id: string
  photos?: string[]
  title: string
  address?: string
  mapAddress?: string
  price: number
  latitude?: number | null
  longitude?: number | null
}

type AstaMapProps = {
  listings?: MapListing[]
  point?: { latitude: number; longitude: number } | null
  onPick?: (latitude: number, longitude: number) => void
  selectedId?: string | null
  target?: AddressPlace
  focusVersion?: number
  searchBar?: React.ReactNode
  height?: string
  area?: string
  loading?: boolean
  onArea?: (bbox: string) => void
}

const ASTANA_CENTER: [number, number] = [51.1282, 71.4304]

function ClickToPick({ onPick }: { onPick?: AstaMapProps['onPick'] }) {
  useMapEvents({
    click(event) {
      onPick?.(event.latlng.lat, event.latlng.lng)
    },
  })

  return null
}

function SearchArea({ onArea }: { onArea: (bbox: string) => void }) {
  const map = useMap()
  return (
    <button
      type="button"
      className="absolute bottom-7 left-1/2 -translate-x-1/2 z-[500] rounded-full bg-white shadow px-4 py-2 text-sm font-semibold whitespace-nowrap"
      onClick={() => onArea(map.getBounds().toBBoxString())}
    >
      {tr('Искать в этой области')}
    </button>
  )
}

export default function AstaMap({
  listings = [],
  point = null,
  onPick,
  selectedId,
  target,
  focusVersion,
  searchBar,
  onArea,
  area,
  loading,
  height = '520px',
}: AstaMapProps) {
  const [map, setMap] = useState<LeafletMap | null>(null)
  const savedView = useRef<{ center: [number, number]; zoom: number } | null>(null)
  const [tileError, setTileError] = useState(false)
  const [expanded, expand] = useState(false)
  const locatedListings = listings.filter(
    (listing) => Number.isFinite(listing.latitude) && Number.isFinite(listing.longitude),
  )

  const selectedListing = locatedListings.find((listing) => listing.id === selectedId)
  const firstLocated = locatedListings[0]

  const active = selectedListing || target
  const label =
    selectedListing?.mapAddress || selectedListing?.address || (target && target.address + ', ' + target.city)
  const activeId =
    selectedListing?.id ??
    (target &&
      locatedListings.find((l) => l.latitude === target.latitude && l.longitude === target.longitude)?.id)
  const center: [number, number] = active
    ? [active.latitude!, active.longitude!]
    : point
      ? [point.latitude, point.longitude]
      : firstLocated
        ? [firstLocated.latitude!, firstLocated.longitude!]
        : ASTANA_CENTER

  const viewKey = JSON.stringify([
    selectedId,
    target,
    focusVersion,
    area,
    point,
    locatedListings.map((l) => [l.id, l.latitude, l.longitude]),
  ])
  const appliedKey = useRef('')
  useEffect(() => {
    if (!map || loading) return
    if (savedView.current) {
      const { center, zoom } = savedView.current
      savedView.current = null
      map.setView(center, zoom, { animate: false })
    } else if (appliedKey.current !== viewKey) {
      if (active || point)
        map.setView(
          center,
          active ? (!selectedListing && target?.kind === 'street' ? 15 : 18) : Math.max(17, map.getZoom()),
          {
            animate: false,
          },
        )
      else if (!area && locatedListings.length > 1 && map.getSize().x > 150) {
        map.fitBounds(
          locatedListings.map((l) => [l.latitude!, l.longitude!] as [number, number]),
          { padding: [62, 65], maxZoom: 15, animate: false },
        )
      } else if (!area && firstLocated) map.setView(center, 15, { animate: false })
    }
    appliedKey.current = viewKey
  }, [map, viewKey, loading])

  const toggleSize = () => {
    if (map) {
      const { lat, lng } = map.getCenter()
      savedView.current = { center: [lat, lng], zoom: map.getZoom() }
    }
    expand((value) => !value)
  }
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !(e.target instanceof HTMLInputElement)) toggleSize()
    }
    if (expanded) window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [expanded, map])
  const content = (
    <div
      className={
        expanded
          ? 'fixed inset-0 z-[100] bg-white'
          : 'relative isolate overflow-hidden rounded-2xl border border-border'
      }
      style={{ height: expanded ? '100dvh' : height, width: '100%' }}
    >
      <button
        type="button"
        className="absolute top-3 right-3 z-[500] bg-white px-3 py-2 rounded-xl shadow text-sm"
        onClick={toggleSize}
      >
        {expanded ? tr('Свернуть') : tr('На весь экран')}
      </button>
      {expanded && searchBar && (
        <div className="absolute left-14 right-32 max-w-lg top-3 z-[700]">{searchBar}</div>
      )}
      <MapContainer
        ref={setMap}
        key={String(expanded)}
        center={center}
        zoom={active || point ? 17 : 12}
        scrollWheelZoom
        className="h-full w-full"
      >
        <ClickToPick onPick={onPick} />
        {onArea && !loading && <SearchArea onArea={onArea} />}
        {onArea && !active && (loading || !locatedListings.length) && (
          <div
            role="status"
            className="absolute z-[450] left-3 right-3 top-24 rounded-xl bg-white/95 p-3 text-center text-sm shadow"
          >
            {loading
              ? tr('Загружаем объявления…')
              : listings.length
                ? tr('Уточните улицу и номер дома в строке поиска.')
                : tr('Здесь нет квартир по выбранным условиям.')}
          </div>
        )}

        {tileError && (
          <div className="absolute z-[450] inset-x-4 bottom-16 bg-white p-3 text-sm rounded-lg" role="alert">
            {tr('Карта загружается не полностью. Проверьте подключение или откройте список.')}
          </div>
        )}
        <TileLayer
          eventHandlers={{ tileerror: () => setTileError(true) }}
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {point && (
          <CircleMarker
            center={[point.latitude, point.longitude]}
            radius={10}
            pathOptions={{ color: '#1d4ed8', fillColor: '#3b82f6', fillOpacity: 0.9 }}
          >
            <Popup>{tr('Точка объявления')}</Popup>
          </CircleMarker>
        )}

        {active && !activeId && (
          <Marker
            position={center}
            title={label}
            icon={divIcon({
              className: '',
              iconSize: [26, 34],
              iconAnchor: [13, 33],
              html: '<div style="width:26px;height:26px;background:#e11d48;border:3px solid white;border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:0 2px 7px #0005"></div>',
            })}
          >
            <Tooltip permanent direction="top" offset={[0, -33]}>
              <b>{label}</b>
            </Tooltip>
          </Marker>
        )}
        {locatedListings.map((listing) => (
          <Marker
            key={listing.id}
            title={listing.title + ' · ' + listing.price.toLocaleString(locale()) + tr(' ₸ за ночь')}
            position={[listing.latitude!, listing.longitude!]}
            icon={divIcon({
              className: '',
              iconSize: [108, 32],
              html:
                '<div class="map-price ' +
                (activeId === listing.id ? 'picked' : '') +
                '">' +
                Number(listing.price).toLocaleString(locale()) +
                ' ₸</div>',
            })}
          >
            {activeId === listing.id && (
              <Tooltip permanent direction="top" offset={[0, -18]}>
                <b>{label}</b>
              </Tooltip>
            )}
            <Popup>
              {listing.photos?.[0] && (
                <div className="w-48 h-24 rounded-lg overflow-hidden mb-2">
                  <ListingImage
                    src={listing.photos[0]}
                    alternatives={listing.photos?.slice(1)}
                    alt={listing.title}
                  />
                </div>
              )}
              <strong>{listing.title}</strong>
              <br />
              {tr('Адрес ·')} {listing.mapAddress || listing.address || tr('не указан')}
              <br />
              {listing.price.toLocaleString(locale())} {tr('₸ за ночь')}
              <br />
              <Link to={`/listings/${listing.id}`}>{tr('Открыть объявление')}</Link>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  )
  return expanded ? createPortal(content, document.body) : content
}
