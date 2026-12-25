import { tr, locale } from '@/i18n'
import StayDates, { countLabel } from '@/components/StayDates'
import AddressInput, { fullAddress, listingAddress, externalMap } from '@/components/AddressInput'
import { AmenityTags } from '@/components/listings/amenities'
import { ListingImage } from '@/components/listings/ListingPhotos'
import type { AddressPlace } from '@/types'
import AstaMap from '@/components/AstaMap'
import { Link } from 'react-router-dom'
import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SlidersHorizontal, Search, X } from 'lucide-react'
import { useListingsStore } from '@/store/listingsStore'
import ListingCard from '@/components/listings/ListingCard'
import ListingFilters from '@/components/listings/ListingFilters'

const SORT_OPTIONS = [
  { value: 'newest', label: 'Сначала новые' },
  { value: 'price_asc', label: 'Цена: по возрастанию' },
  { value: 'price_desc', label: 'Цена: по убыванию' },
  { value: 'rating', label: 'По рейтингу арендодателя' },
]

export default function ListingsPage() {
  const {
    failed,
    resetFilters,
    place,
    currentPage,
    totalPages,
    listings,
    total,
    isLoading,
    filters,
    setFilters,
    fetchListings,
  } = useListingsStore()
  const [searchParams] = useSearchParams()
  const [[start, end], dates] = useState([
    searchParams.get('startDate') || '',
    searchParams.get('endDate') || '',
  ])
  const [showFilters, setShowFilters] = useState(false)
  const [searchInput, setSearchInput] = useState('')
  const [view, setView] = useState<'list' | 'map'>(searchParams.get('view') === 'map' ? 'map' : 'list')
  const [focusVersion, refocus] = useState(0)
  const [selectedListing, setSelectedListing] = useState<string | null>(null)

  useEffect(() => {
    const init: any = {}
    if (searchParams.get('search')) init.search = searchParams.get('search')
    if (searchParams.get('priceMin')) init.priceMin = Number(searchParams.get('priceMin'))
    if (searchParams.get('priceMax')) init.priceMax = Number(searchParams.get('priceMax'))
    if (searchParams.get('district')) init.district = searchParams.get('district')
    if (searchParams.get('startDate') && searchParams.get('endDate')) {
      init.startDate = searchParams.get('startDate')
      init.endDate = searchParams.get('endDate')
    }
    fetchListings({ page: 1, limit: 12, sortBy: 'newest', ...init })
    if (init.search) setSearchInput(init.search)
  }, [searchParams])

  useEffect(() => {
    setSearchInput(filters.search || '')
    dates([filters.startDate || '', filters.endDate || ''])
  }, [filters.startDate, filters.endDate, filters.search])
  useEffect(() => {
    if (!filters.search && !filters.bbox) setSelectedListing(null)
  }, [filters.search, filters.bbox])
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (/\d/.test(searchInput)) setView('map')
    setSelectedListing(null)
    refocus((v) => v + 1)
    setFilters({ search: searchInput.trim() || undefined, bbox: undefined })
  }

  const chooseComplex = (name: string) => {
    const search = tr('ЖК') + ' ' + name
    setSearchInput(search)
    setSelectedListing(null)
    setFilters({ search, bbox: undefined })
  }
  const chooseAddress = (p: AddressPlace) => {
    const search = fullAddress(p)
    setSearchInput(search)
    setSelectedListing(null)
    refocus((v) => v + 1)
    setView('map')
    setFilters({ search, bbox: undefined })
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6">
      {/* Top bar */}
      <div className="flex flex-col lg:flex-row gap-3 mb-3">
        <form
          onSubmit={handleSearch}
          className="flex-1 flex items-center bg-white rounded-xl border border-border px-4 py-2.5 gap-2 shadow-sm"
        >
          <button aria-label={tr('Найти')} type="submit" className="p-1 text-primary-600">
            <Search size={17} />
          </button>
          <AddressInput
            placeholder={tr('Улица и дом, район, ЖК или название')}
            value={searchInput}
            onChange={setSearchInput}
            onSelect={chooseAddress}
            onComplex={chooseComplex}
          />
          {searchInput && (
            <button
              type="button"
              aria-label={tr('Очистить поиск')}
              onClick={() => {
                setSearchInput('')
                setSelectedListing(null)
                setFilters({ search: undefined })
              }}
            >
              <X className="w-4 h-4 text-gray-400 hover:text-gray-600" />
            </button>
          )}
        </form>
        <select
          aria-label={tr('Сортировка')}
          value={filters.sortBy || 'newest'}
          onChange={(e) => setFilters({ sortBy: e.target.value as any })}
          className="bg-white border border-border rounded-xl px-4 py-2.5 text-sm text-gray-700 outline-none cursor-pointer shadow-sm"
        >
          {SORT_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {tr(o.label)}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 rounded-xl border border-border bg-white p-1 shadow-sm">
          <button
            type="button"
            aria-pressed={view === 'list'}
            onClick={() => setView('list')}
            className={`rounded-lg px-3 py-2 text-sm ${view === 'list' ? 'bg-primary-600 text-white' : 'text-gray-600'}`}
          >
            {tr('Список')}
          </button>
          <button
            type="button"
            aria-pressed={view === 'map'}
            onClick={() => setView('map')}
            className={`rounded-lg px-3 py-2 text-sm ${view === 'map' ? 'bg-primary-600 text-white' : 'text-gray-600'}`}
          >
            {tr('Карта')}
          </button>
        </div>
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="md:hidden flex items-center gap-2 bg-white border border-border rounded-xl px-4 py-2.5 text-sm font-medium shadow-sm"
        >
          <SlidersHorizontal className="w-4 h-4" />
          {tr('Фильтры')}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-4 mb-4 rounded-xl bg-white border border-border p-3">
        <StayDates
          start={start}
          end={end}
          change={(a, b) => {
            dates([a, b])
            if (!a || b) setFilters({ startDate: a || undefined, endDate: b || undefined })
          }}
        />
        {start && !end && <span className="text-sm">{tr('Выберите дату выезда для поиска')}</span>}
        {filters.bbox && (
          <button className="btn-text" onClick={() => setFilters({ bbox: undefined })}>
            {tr('Искать по всему городу ×')}
          </button>
        )}
      </div>
      <div className="flex gap-6">
        {/* Desktop Filters */}
        <aside className="hidden md:block w-64 flex-shrink-0 h-fit rounded-2xl">
          <ListingFilters />
        </aside>

        {/* Listings grid */}
        <div className="flex-1 min-w-0">
          {!isLoading && (
            <p className="text-sm text-text mb-4">
              {failed ? tr('Не удалось загрузить объявления') : countLabel(total)}
            </p>
          )}
          {failed ? (
            <button className="btn-primary" onClick={() => fetchListings()}>
              {tr('Повторить')}
            </button>
          ) : isLoading && view === 'list' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {[...Array(9)].map((_, i) => (
                <div key={i} className="card h-72 animate-pulse">
                  <div className="h-48 bg-gray-200 rounded-t-2xl" />
                  <div className="p-4 space-y-2">
                    <div className="h-4 bg-gray-200 rounded w-3/4" />
                    <div className="h-3 bg-gray-200 rounded w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : view === 'map' ? (
            <div className="grid grid-cols-1 lg:grid-cols-[1.35fr_1fr] gap-4">
              <div id="results-map" className="min-w-0">
                <AstaMap
                  listings={listings}
                  selectedId={selectedListing}
                  target={place}
                  searchBar={
                    <form
                      className="rounded-xl bg-white py-2 px-3 flex items-center gap-2 shadow-lg"
                      onSubmit={handleSearch}
                    >
                      <button aria-label={tr('Найти дом')} type="submit" className="text-primary-600">
                        <Search size={16} />
                      </button>
                      <AddressInput
                        placeholder={tr('Улица и дом')}
                        value={searchInput}
                        onChange={setSearchInput}
                        onSelect={chooseAddress}
                        onComplex={chooseComplex}
                      />
                      {searchInput && (
                        <button
                          type="button"
                          aria-label={tr('Сбросить адрес')}
                          onClick={() => {
                            setSearchInput('')
                            setSelectedListing(null)
                            setFilters({ search: undefined })
                          }}
                        >
                          <X size={16} />
                        </button>
                      )}
                    </form>
                  }
                  focusVersion={focusVersion}
                  area={filters.bbox}
                  loading={isLoading}
                  onArea={(bbox) => {
                    setSelectedListing(null)
                    setFilters({ bbox, search: undefined })
                  }}
                  height="min(62vh,560px)"
                />
                {listings.length > 0 && (
                  <p className="text-sm text-slate-600 mt-2">
                    {tr('Нажмите на адрес, чтобы приблизить дом. Нажмите на цену, чтобы открыть карточку.')}
                  </p>
                )}
              </div>
              <div className="space-y-3 max-h-[560px] overflow-auto">
                {place && (
                  <button
                    className="w-full rounded-xl border border-primary-200 bg-primary-50 p-4 text-left"
                    onClick={() => {
                      setSelectedListing(null)
                      refocus((v) => v + 1)
                    }}
                  >
                    <strong className="block text-primary-600">{place.address}</strong>
                    <span className="text-sm">
                      {tr(place.city)} · {place.kind === 'house' ? tr('Дом') : tr('Улица')}
                    </span>
                  </button>
                )}
                {!isLoading && !listings.length && (
                  <p className="text-sm text-slate-600">
                    {place
                      ? tr('По этому адресу нет объявлений с выбранными условиями.')
                      : tr('Здесь нет объявлений. Измените область поиска или фильтры.')}
                  </p>
                )}
                {listings.map((l) => (
                  <article
                    className={
                      'bg-white rounded-xl border p-4 space-y-2 ' +
                      (selectedListing === l.id
                        ? 'border-primary-500 ring-1 ring-primary-500'
                        : 'border-border')
                    }
                    key={l.id}
                  >
                    {l.photos?.length > 0 && (
                      <div className="h-32 rounded-lg overflow-hidden">
                        <ListingImage
                          src={l.photos[0]}
                          alternatives={l.photos?.slice(1)}
                          alt={l.title}
                          lazy
                        />
                      </div>
                    )}
                    <Link className="block font-bold hover:underline" to={'/listings/' + l.id}>
                      {l.title} ↗
                    </Link>
                    {l.complexName && (
                      <p className="text-sm font-semibold">
                        {tr('ЖК')} {l.complexName}
                      </p>
                    )}
                    {l.latitude != null && l.longitude != null ? (
                      <button
                        className="block text-sm font-medium text-left text-primary-600 hover:underline"
                        onClick={() => {
                          setSelectedListing(l.id)
                          refocus((v) => v + 1)
                          if (window.matchMedia('(max-width:1023px)').matches)
                            document.getElementById('results-map')?.scrollIntoView?.({ block: 'center' })
                        }}
                      >
                        {listingAddress(l)}
                      </button>
                    ) : (
                      <div className="text-sm">
                        <a
                          className="text-primary-600 hover:underline"
                          href={externalMap(l.address)}
                          rel="noreferrer"
                          target="_blank"
                        >
                          {l.address} ↗
                        </a>
                        <p className="text-xs text-slate-500">{tr('Дом не найден. Проверить в 2ГИС')}</p>
                      </div>
                    )}
                    <b className="block">
                      {l.price.toLocaleString(locale())} {tr('₸ / ночь')}
                    </b>
                    <AmenityTags values={l.amenities} />
                  </article>
                ))}
              </div>
            </div>
          ) : listings.length === 0 ? (
            <div className="text-center py-20">
              <div className="text-5xl mb-4">🏠</div>
              <h3 className="text-lg font-semibold text-gray-700 mb-2">{tr('Объявления не найдены')}</h3>
              <p className="text-text text-sm mb-4">
                {tr('Измените параметры поиска или сбросьте фильтры.')}
              </p>
              <button
                onClick={() => {
                  setSearchInput('')
                  resetFilters()
                }}
                className="btn-primary"
              >
                {tr('Сбросить фильтры')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
              {listings.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </div>
          )}
          {!isLoading && totalPages > 1 && (
            <nav className="flex items-center justify-center gap-4 py-5">
              <button
                disabled={currentPage <= 1}
                onClick={() => fetchListings({ ...filters, page: currentPage - 1 })}
              >
                {tr('← Назад')}
              </button>
              {currentPage} / {totalPages}
              <button
                disabled={currentPage >= totalPages}
                onClick={() => fetchListings({ ...filters, page: currentPage + 1 })}
              >
                {tr('Далее →')}
              </button>
            </nav>
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {showFilters && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setShowFilters(false)} />
          <div className="absolute bottom-0 left-0 right-0 bg-white rounded-t-2xl p-4 max-h-[85vh] overflow-y-auto">
            <ListingFilters onClose={() => setShowFilters(false)} />
          </div>
        </div>
      )}
    </div>
  )
}
