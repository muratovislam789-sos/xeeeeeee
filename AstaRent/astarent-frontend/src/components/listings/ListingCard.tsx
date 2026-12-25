import { tr, locale } from '@/i18n'
import { listingAddress, externalMap } from '../AddressInput'
import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Heart, MapPin } from 'lucide-react'
import { AmenityTags } from './amenities'
import { Listing } from '@/types'
import { useListingsStore } from '@/store/listingsStore'
import { useAuthStore } from '@/store/authStore'

import { ListingImage, usePhotoSequence } from './ListingPhotos'

interface ListingCardProps {
  listing: Listing
  compact?: boolean
  index?: number
}

export default function ListingCard({ listing, compact = false, index = 0 }: ListingCardProps) {
  const { toggleFavorite, isFavorited } = useListingsStore()
  const { isAuthenticated } = useAuthStore()
  const favorited = isFavorited(listing.id)

  const handleFavorite = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (isAuthenticated) toggleFavorite(listing.id)
    else navigate('/login')
  }

  const navigate = useNavigate()
  const { photos, index: photo, move, skip, unavailable, retry } = usePhotoSequence(listing.photos)

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: Math.min(index * 0.05, 0.4), ease: 'easeOut' }}
      whileHover={{ y: -4 }}
    >
      <div className="card relative overflow-hidden h-full">
        <Link
          to={'/listings/' + listing.id}
          aria-label={listing.title + ' · ' + listing.address}
          className="absolute inset-0 z-10 rounded-2xl"
        />
        <div className={`relative overflow-hidden ${compact ? 'h-40' : 'h-52'}`}>
          {unavailable ? (
            <button
              type="button"
              className="relative z-20 w-full h-full bg-gray-100 text-sm text-primary-600"
              onClick={retry}
            >
              {tr('Загрузить фото ещё раз')}
            </button>
          ) : (
            <ListingImage key={photos[photo]} src={photos[photo]} alt={listing.title} lazy onBroken={skip} />
          )}
          {photos.length > 1 && (
            <>
              <button
                type="button"
                aria-label={tr('Предыдущее фото')}
                className="photo-arrow z-20 left-2"
                onClick={() => move(-1)}
              >
                ‹
              </button>
              <button
                type="button"
                aria-label={tr('Следующее фото')}
                className="photo-arrow z-20 right-2"
                onClick={() => move(1)}
              >
                ›
              </button>
              <span className="absolute bottom-3 right-3 bg-black/60 text-white rounded-full text-xs px-2.5 py-1">
                {photo + 1} / {photos.length}
              </span>
            </>
          )}
          <motion.button
            aria-label={favorited ? tr('Убрать из избранного') : tr('В избранное')}
            onClick={handleFavorite}
            whileTap={{ scale: 0.85 }}
            className={`absolute z-20 top-3 right-3 w-9 h-9 rounded-full flex items-center justify-center transition-colors duration-200 ${
              favorited
                ? 'bg-error text-white shadow-lg'
                : 'bg-white/90 text-gray-400 hover:text-error hover:bg-white'
            }`}
          >
            <Heart className={`w-4 h-4 ${favorited ? 'fill-current' : ''}`} />
          </motion.button>
          <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-sm text-gray-900 font-bold text-sm px-3 py-1.5 rounded-xl shadow-sm">
            {listing.price.toLocaleString(locale())} {tr('₸ / ночь')}
          </div>
        </div>

        <div className="p-4">
          {listing.landlord?.verified && (
            <p className="text-xs text-green-700">{tr('✓ Владелец проверен')}</p>
          )}
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <h3 className="font-semibold text-gray-900 text-base leading-snug line-clamp-2">
              {listing.title}
            </h3>
            {!!listing.landlord?.reviewCount && (
              <span className="text-sm whitespace-nowrap">★ {listing.landlord.averageRating}</span>
            )}
          </div>
          {listing.complexName && (
            <p className="text-sm font-semibold text-primary-600 mb-1 break-words">
              {tr('ЖК')} {listing.complexName}
            </p>
          )}
          <div className="flex items-center gap-1 text-xs text-text mb-3">
            <MapPin className="w-3 h-3 flex-shrink-0" />
            {listing.latitude != null && listing.longitude != null ? (
              <Link
                className="relative z-20 truncate hover:underline text-primary-600"
                to={'/listings/' + listing.id + '#listing-map'}
              >
                {listingAddress(listing)}
              </Link>
            ) : (
              <a
                href={externalMap(listing.address)}
                target="_blank"
                rel="noreferrer"
                title={tr('Проверить адрес в 2ГИС')}
                className="relative z-20 truncate hover:underline"
              >
                {listingAddress(listing)} ↗
              </a>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-text mb-3">
            <span>{listing.rooms === 'studio' ? tr('Студия') : `${listing.rooms} ${tr('комн.')}`}</span>
            <span className="w-1 h-1 bg-gray-300 rounded-full" />
            <span>
              {listing.floor}/{listing.totalFloors} {tr('эт.')}
            </span>
            <span className="w-1 h-1 bg-gray-300 rounded-full" />
            <span>
              {listing.area} {tr('м²')}
            </span>
          </div>
          <AmenityTags values={listing.amenities} />
        </div>
      </div>
    </motion.div>
  )
}
