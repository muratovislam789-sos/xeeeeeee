import { tr, locale } from '@/i18n'
import React, { useEffect, useState } from 'react'
import { reviewsApi } from '@/api'
import { Review } from '@/types'
import { useAuthStore } from '@/store/authStore'
import { StarRating, StarPicker } from './StarRating'

const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '')
const getPhotoUrl = (photo?: string) => {
  if (!photo) return ''
  if (photo.startsWith('http')) return photo
  return API_URL + photo
}

interface ReviewsSectionProps {
  landlordId: string
  listingId?: string
  averageRating?: number
  reviewCount?: number
}

export default function ReviewsSection({
  landlordId,
  listingId,
  averageRating = 0,
  reviewCount = 0,
}: ReviewsSectionProps) {
  const { isAuthenticated, user } = useAuthStore()
  const [reviews, setReviews] = useState<Review[]>([])
  const [loading, setLoading] = useState(true)
  const load = () => {
    setLoading(true)
    reviewsApi
      .getForLandlord(landlordId)
      .then((r) => setReviews(r.data.data?.reviews || []))
      .catch(() => setReviews([]))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [landlordId])

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-gray-900 text-sm mb-1">{tr('Отзывы об арендодателе')}</h3>
          <StarRating value={averageRating} reviewCount={reviewCount} />
        </div>
      </div>
      <p className="text-sm text-gray-500 mb-3">
        {tr('Отзывы оставляют после проживания в разделе')}{' '}
        <a className="text-primary-600" href="/bookings">
          {tr('«Брони»')}
        </a>
        .
      </p>
      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-16 bg-gray-100 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <p className="text-sm text-text">{tr('Пока нет отзывов об этом арендодателе.')}</p>
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <div key={r.id} className="flex gap-3 pb-4 border-b border-border last:border-0 last:pb-0">
              {r.author.avatar ? (
                <img
                  src={getPhotoUrl(r.author.avatar)}
                  alt={r.author.name}
                  className="w-9 h-9 rounded-full object-cover flex-shrink-0"
                />
              ) : (
                <div className="w-9 h-9 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-bold text-sm flex-shrink-0">
                  {r.author.name?.[0]}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium text-gray-900 text-sm">{r.author.name}</p>
                  <span className="text-xs text-text flex-shrink-0">
                    {new Date(r.createdAt).toLocaleDateString(locale())}
                  </span>
                </div>
                <StarRating value={r.rating} showValue={false} size={13} />
                {r.comment && <p className="text-sm text-gray-600 mt-1.5 leading-relaxed">{r.comment}</p>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
