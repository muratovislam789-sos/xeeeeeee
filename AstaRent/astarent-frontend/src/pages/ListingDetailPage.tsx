import { tr, locale } from '@/i18n'
import { AMENITIES, AmenityTags } from '@/components/listings/amenities'
import { Report } from './Portal'
import { listingAddress, externalMap } from '@/components/AddressInput'
import AstaMap from '@/components/AstaMap'
import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { Heart, MapPin, ChevronLeft, MessageCircle, Share2, Eye } from 'lucide-react'
import { listingsApi } from '@/api'
import { Listing } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { useListingsStore } from '@/store/listingsStore'
import { useChatStore } from '@/store/chatStore'
import { StarRating } from '@/components/ui/StarRating'
import ReviewsSection from '@/components/ui/ReviewsSection'
import ListingCalendar from '@/components/listings/ListingCalendar'

import ListingPhotos, { photoUrl } from '@/components/listings/ListingPhotos'

export default function ListingDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuthStore()
  const { toggleFavorite, isFavorited } = useListingsStore()
  const { startChat } = useChatStore()
  const [listing, setListing] = useState<Listing | null>(null)
  const [loading, setLoading] = useState(true)

  const [focusVersion, refocus] = useState(0)
  useEffect(() => {
    if (listing && window.location.hash === '#listing-map')
      document.getElementById('listing-map')?.scrollIntoView?.({ block: 'center' })
  }, [listing?.id])

  const [contacting, setContacting] = useState(false)

  useEffect(() => {
    if (!id) return
    setLoading(true)
    listingsApi
      .getById(id)
      .then((r) => {
        setListing(r.data.data)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [id])

  const handleContact = async () => {
    if (!isAuthenticated) {
      navigate('/login')
      return
    }
    if (!listing) return
    setContacting(true)
    try {
      const chat = await startChat(listing.id)
      navigate('/chats/' + chat.id)
    } finally {
      setContacting(false)
    }
  }

  if (loading)
    return (
      <div className="max-w-5xl mx-auto px-4 py-8 animate-pulse">
        <div className="h-96 bg-gray-200 rounded-2xl mb-6" />
        <div className="h-8 bg-gray-200 rounded w-2/3 mb-4" />
      </div>
    )

  if (!listing)
    return (
      <div className="max-w-5xl mx-auto px-4 py-20 text-center">
        <div className="text-5xl mb-4">😕</div>
        <h2 className="text-xl font-bold text-gray-700">{tr('Объявление не найдено')}</h2>
        <button onClick={() => navigate('/listings')} className="btn-primary mt-4">
          {tr('Назад к списку')}
        </button>
      </div>
    )

  const favorited = isFavorited(listing.id)
  const roomLabel = listing.rooms === 'studio' ? tr('Студия') : `${listing.rooms}${tr('-комн. квартира')}`

  const amenityList = AMENITIES.filter((a) => listing.amenities?.[a.k])

  return (
    <div className="max-w-5xl mx-auto px-4 py-6">
      <button
        onClick={() => navigate(-1)}
        className="flex items-center gap-1.5 text-sm text-text hover:text-primary-600 transition-colors mb-4"
      >
        <ChevronLeft className="w-4 h-4" /> {tr('Назад')}
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <ListingPhotos key={listing.id} photos={listing.photos || []} title={listing.title} />

          {!listing.photos?.length && user?.id === listing.landlord?.id && (
            <button className="btn-primary" onClick={() => navigate('/listings/edit/' + listing.id)}>
              {tr('Добавить фотографии')}
            </button>
          )}
          {/* Инфо */}
          <div className="card p-6">
            <div className="flex items-start justify-between gap-4 mb-2">
              <div className="min-w-0 break-words">
                <h1 className="text-xl font-bold text-gray-900">{listing.title}</h1>
                <p className="text-sm text-gray-500">
                  {roomLabel}, {listing.area} {tr('м²')}
                </p>
              </div>
              <div className="text-right whitespace-nowrap lg:hidden">
                <p className="text-2xl font-bold text-primary-600">
                  {listing.price.toLocaleString(locale())} ₸
                </p>
                <p className="text-xs text-text">{tr('за ночь')}</p>
              </div>
            </div>
            {listing.complexName && (
              <p className="text-sm font-semibold text-primary-600 mb-1 break-words">
                {tr('ЖК')} {listing.complexName}
              </p>
            )}
            <div className="flex items-center gap-1.5 text-sm text-text mb-4">
              <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
              {listing.latitude != null && listing.longitude != null ? (
                <button
                  type="button"
                  className="text-primary-600 hover:underline text-left"
                  onClick={() => {
                    refocus((v) => v + 1)
                    document
                      .getElementById('listing-map')
                      ?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
                  }}
                >
                  {listingAddress(listing)} {tr('· На карте')}
                </button>
              ) : (
                <a
                  href={externalMap(listing.address)}
                  className="text-primary-600 hover:underline"
                  rel="noreferrer"
                  target="_blank"
                >
                  {listingAddress(listing)} {tr('· Найти в 2ГИС ↗')}
                </a>
              )}
            </div>
            <div className="grid grid-cols-3 gap-3 py-4 border-y border-border mb-4">
              {[
                { label: tr('Комнаты'), value: listing.rooms === 'studio' ? tr('Студия') : listing.rooms },
                { label: tr('Этаж'), value: `${listing.floor}/${listing.totalFloors}` },
                { label: tr('Площадь'), value: `${listing.area} ${tr('м²')}` },
              ].map((d) => (
                <div key={d.label} className="text-center">
                  <p className="font-bold text-gray-900 text-base">{d.value}</p>
                  <p className="text-xs text-text mt-0.5">{d.label}</p>
                </div>
              ))}
            </div>
            {listing.description && (
              <div className="mb-4">
                <h3 className="font-semibold text-gray-900 mb-2 text-sm">{tr('Описание')}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{listing.description}</p>
              </div>
            )}
            {amenityList.length > 0 && (
              <div>
                <h3 className="font-semibold text-gray-900 mb-3 text-sm">{tr('Удобства')}</h3>
                <AmenityTags values={listing.amenities} />
              </div>
            )}
          </div>

          {listing.latitude != null && listing.longitude != null && (
            <div id="listing-map" className="space-y-2">
              <AstaMap
                listings={[listing]}
                selectedId={listing.id}
                focusVersion={focusVersion}
                height="340px"
              />
              {listing.mapAddress && (
                <p className="text-xs text-slate-500">
                  {tr('Дом найден по адресу.')}{' '}
                  {listing.addressCity === 'Алматы' && listing.district !== 'Другой'
                    ? tr('В объявлении указан район ') +
                      tr(listing.district) +
                      tr(' в Астане. Уточните город у владельца.')
                    : ''}
                </p>
              )}
            </div>
          )}
          {isAuthenticated && user?.id !== listing.landlord.id && <Report id={listing.id} />}
          <ListingCalendar
            key={listing.id}
            price={listing.price}
            deposit={listing.depositAmount || 0}
            listingId={listing.id}
            isOwner={user?.id === listing.landlord?.id}
            isAuthenticated={isAuthenticated}
            userRole={user?.role}
            onLogin={() => navigate('/login')}
          />

          {/* Отзывы об арендодателе */}
          {listing.landlord?.id && (
            <ReviewsSection
              landlordId={listing.landlord.id}
              listingId={listing.id}
              averageRating={listing.landlord.averageRating || 0}
              reviewCount={listing.landlord.reviewCount || 0}
            />
          )}
        </div>

        {/* Правая колонка */}
        <div className="space-y-4">
          <div className="card p-5 sticky top-20">
            <p className="text-2xl font-bold text-primary-600 mb-0.5">
              {listing.price.toLocaleString(locale())} ₸
            </p>
            <p className="text-xs text-text mb-5">{tr('за ночь')}</p>
            {user?.id !== listing.landlord?.id && (
              <button
                onClick={handleContact}
                disabled={contacting}
                className="btn-primary w-full flex items-center justify-center gap-2 mb-3"
              >
                <MessageCircle className="w-4 h-4" />
                {contacting ? tr('Открываем чат...') : tr('Связаться с арендодателем')}
              </button>
            )}
            {listing.landlord.verified && (
              <p className="mb-3 text-sm text-green-700">{tr('✓ Владелец проверен')}</p>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => (isAuthenticated ? toggleFavorite(listing.id) : navigate('/login'))}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl border text-sm font-medium transition-all ${favorited ? 'bg-error/10 border-error text-error' : 'border-border text-gray-700 hover:border-gray-400'}`}
              >
                <Heart className={`w-4 h-4 ${favorited ? 'fill-current' : ''}`} />
                {favorited ? tr('В избранном') : tr('В избранное')}
              </button>
              <button className="px-3 py-2.5 rounded-xl border border-border text-gray-700 hover:border-gray-400 transition-all">
                <Share2 className="w-4 h-4" />
              </button>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-text mt-3 justify-center">
              <Eye className="w-3.5 h-3.5" /> {listing.viewsCount} {tr('просмотров')}
            </div>
          </div>

          <div className="card p-5">
            <h3 className="font-semibold text-gray-900 mb-4 text-sm">{tr('Арендодатель')}</h3>
            <div className="flex items-center gap-3">
              {listing.landlord?.avatar ? (
                <img
                  src={photoUrl(listing.landlord.avatar)}
                  alt={listing.landlord.name}
                  className="w-12 h-12 rounded-full object-cover"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-bold text-lg">
                  {listing.landlord?.name?.[0]}
                </div>
              )}
              <div>
                <p className="font-semibold text-gray-900">{listing.landlord?.name}</p>
                <p className="text-xs text-success flex items-center gap-1 mt-0.5">
                  <span className="w-1.5 h-1.5 bg-success rounded-full" /> {tr('Арендодатель')}
                </p>
              </div>
            </div>
            {(listing.landlord?.reviewCount ?? 0) > 0 && (
              <div className="mt-3">
                <StarRating
                  value={listing.landlord?.averageRating || 0}
                  reviewCount={listing.landlord?.reviewCount}
                  size={14}
                />
              </div>
            )}
            {listing.landlord?.phone && (
              <>
                <a
                  href={'tel:' + listing.landlord.phone}
                  className="block mt-4 text-sm text-primary-600 font-medium hover:underline"
                >
                  {listing.landlord.phone}
                </a>
                <a
                  target="_blank"
                  rel="noreferrer"
                  href={
                    'https://wa.me/' +
                    listing.landlord.phone.replace(/\D/g, '') +
                    '?text=' +
                    encodeURIComponent(tr('Здравствуйте! Пишу по объявлению: ') + listing.title)
                  }
                  className="btn-primary mt-3 w-full flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700"
                >
                  {tr('Написать в WhatsApp')}
                </a>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
