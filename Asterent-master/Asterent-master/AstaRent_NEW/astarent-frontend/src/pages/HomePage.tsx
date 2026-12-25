import { tr } from '@/i18n'
import AddressInput, { fullAddress } from '@/components/AddressInput'
import StayDates, { countLabel } from '@/components/StayDates'
import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Search, MapPin, ChevronRight, Map as MapIcon } from 'lucide-react'
import { useListingsStore } from '@/store/listingsStore'
import ListingCard from '@/components/listings/ListingCard'

const DISTRICTS = [
  {
    name: 'Есиль',
    img: 'https://core-pht-proxy.maps.yandex.ru/v1/photos/download?photo_id=atCnKp8bPx_FV-49VBV0ww&image_size=XL',
  },
  { name: 'Алматы', img: 'https://fb.ru/misc/i/gallery/33430/1543246.jpg' },
  {
    name: 'Сарыарка',
    img: 'https://core-pht-proxy.maps.yandex.ru/v1/photos/download?photo_id=t52k4igaZjmDFlBBio5ZJQ&image_size=X5L',
  },
  {
    name: 'Байконур',
    img: 'https://core-pht-proxy.maps.yandex.ru/v1/photos/download?photo_id=aQELYAnfiWBLqdiCvo69NA&image_size=X4L',
  },
]

export default function HomePage() {
  const navigate = useNavigate()
  const [[start, end], dates] = useState(['', ''])
  const { failed, districtCounts, listings, isLoading, fetchListings } = useListingsStore()
  const [query, setQuery] = useState('')
  const [priceFrom, setPriceFrom] = useState('')
  const [priceTo, setPriceTo] = useState('')

  React.useEffect(() => {
    fetchListings({ limit: 6, sortBy: 'newest' })
  }, [])

  const error =
    start && !end
      ? tr('Выберите дату выезда')
      : start && end && end <= start
        ? tr('Выезд должен быть позже заезда')
        : Number(priceFrom) < 0 || Number(priceTo) < 0
          ? tr('Цена не может быть отрицательной')
          : priceFrom && priceTo && Number(priceTo) < Number(priceFrom)
            ? tr('Верхняя граница цены ниже нижней')
            : ''
  const handleSearch = (map = false, search = query) => {
    const params = new URLSearchParams()
    if (error) return
    if (map) params.set('view', 'map')
    if (start && end) {
      params.set('startDate', start)
      params.set('endDate', end)
    }
    if (search.trim()) params.set('search', search.trim())
    if (priceFrom) params.set('priceMin', priceFrom)
    if (priceTo) params.set('priceMax', priceTo)
    navigate('/listings?' + params.toString())
  }

  return (
    <div>
      {/* Hero */}
      <section className="relative isolate flex items-center bg-slate-900 min-h-[460px] py-12 md:py-16 lg:min-h-[490px]">
        <img
          src="https://i.pinimg.com/1200x/16/01/a1/1601a122fa2792080fd1e57c50abc8ab.jpg"
          alt={tr('Астана')}
          className="absolute inset-0 -z-20 w-full h-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-slate-950/30 via-slate-950/50 to-slate-950/80" />
        <div className="mx-auto w-full max-w-6xl px-4 sm:px-8 text-center">
          <h1 className="font-extrabold text-white text-3xl sm:text-4xl lg:text-5xl tracking-tight leading-tight drop-shadow-lg">
            {tr('Жильё в Астане посуточно')}
          </h1>
          <p className="text-white/90 mt-3 mb-7 text-sm sm:text-lg">
            {tr('Выберите район и даты, чтобы увидеть свободные квартиры')}
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              handleSearch(/\d/.test(query))
            }}
            className="mx-auto max-w-xl lg:max-w-none search-panel text-left shadow-2xl rounded-3xl p-3 lg:p-4 bg-white"
          >
            <div className="grid grid-cols-1 gap-3 lg:items-center lg:grid-cols-[minmax(200px,1fr)_minmax(276px,1.12fr)_minmax(205px,.85fr)_auto]">
              <div className="block px-2">
                <span className="flex gap-1.5 items-center text-xs font-semibold text-gray-700">
                  <MapPin size={15} className="text-primary-600" />
                  {tr('Куда')}
                </span>
                <AddressInput
                  placeholder={tr('Район, адрес, ЖК или название')}
                  value={query}
                  onChange={setQuery}
                  onComplex={(name) => {
                    const term = tr('ЖК') + ' ' + name
                    setQuery(term)
                    handleSearch(false, term)
                  }}
                  onSelect={(p) => {
                    setQuery(fullAddress(p))
                    handleSearch(true, fullAddress(p))
                  }}
                  className="w-full min-w-0 bg-transparent text-sm pt-1.5"
                />
              </div>
              <div className="px-2 lg:border-x border-border">
                <StayDates start={start} end={end} change={(a, b) => dates([a, b])} />
              </div>
              <div className="px-2">
                <p className="text-xs font-semibold text-gray-700 mb-1">{tr('Цена за ночь, ₸')}</p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    aria-label={tr('Цена от')}
                    placeholder={tr('От')}
                    value={priceFrom}
                    onChange={(e) => setPriceFrom(e.target.value)}
                    className="w-full min-w-0 rounded-lg bg-slate-50 px-2 py-1.5 text-sm"
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    aria-label={tr('Цена до')}
                    placeholder={tr('До')}
                    value={priceTo}
                    onChange={(e) => setPriceTo(e.target.value)}
                    className="w-full min-w-0 rounded-lg bg-slate-50 px-2 py-1.5 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="btn-primary flex h-12 items-center justify-center gap-2"
                disabled={!!error}
              >
                <Search size={18} />
                {tr('Найти')}
              </button>
            </div>
            {error && (
              <p className="text-sm text-red-700 mt-3 px-2" role="status">
                {error}
              </p>
            )}
          </form>
          <button
            type="button"
            className="text-white font-medium text-sm inline-flex gap-2 items-center mt-5 bg-black/40 rounded-full px-4 py-2 border border-white/30 hover:bg-black/60 disabled:opacity-60"
            disabled={!!error}
            onClick={() => handleSearch(true)}
          >
            <MapIcon size={17} />
            {tr('Смотреть на карте')}
          </button>
        </div>
      </section>

      {/* Districts */}
      <section className="max-w-7xl mx-auto px-4 py-10">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">{tr('Популярные районы')}</h2>
          <button onClick={() => navigate('/listings')} className="btn-text flex items-center gap-1 text-sm">
            {tr('Все районы')} <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {DISTRICTS.map((d) => (
            <button
              key={tr(d.name)}
              onClick={() => navigate('/listings?district=' + d.name)}
              className="relative h-36 rounded-2xl overflow-hidden group cursor-pointer bg-slate-800"
            >
              <img
                src={d.img}
                alt={tr(d.name)}
                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
              <div className="absolute bottom-3 left-3 text-left">
                <p className="text-white font-bold text-base">{tr(d.name)}</p>
                <p className="text-white/80 text-xs">
                  {failed ? '' : isLoading ? '…' : countLabel(districtCounts[d.name] || 0)}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Latest listings */}
      <section className="max-w-7xl mx-auto px-4 pb-12">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-gray-900">{tr('Последние объявления')}</h2>
          <button onClick={() => navigate('/listings')} className="btn-text flex items-center gap-1 text-sm">
            {tr('Все объявления')} <ChevronRight className="w-4 h-4" />
          </button>
        </div>
        {failed ? (
          <div role="alert" className="card p-5">
            {tr('Не удалось получить объявления.')}{' '}
            <button className="btn-text" onClick={() => fetchListings({ limit: 6, sortBy: 'newest' })}>
              {tr('Повторить')}
            </button>
          </div>
        ) : !isLoading && !listings.length ? (
          <p className="text-text">{tr('Пока нет опубликованных квартир.')}</p>
        ) : isLoading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="card h-72 animate-pulse">
                <div className="h-48 bg-gray-200 rounded-t-2xl" />
                <div className="p-4 space-y-2">
                  <div className="h-4 bg-gray-200 rounded w-3/4" />
                  <div className="h-3 bg-gray-200 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {listings.map((l) => (
              <ListingCard key={l.id} listing={l} />
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
