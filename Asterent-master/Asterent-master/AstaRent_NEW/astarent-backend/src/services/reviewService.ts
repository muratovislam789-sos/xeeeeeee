import { reviewRepository } from '../repositories/reviewRepository'
import { AppError } from './authService'

export const reviewService = {
  async create(authorId: string, landlordId: string, rating: number, comment?: string, listingId?: string) {
    throw new AppError('Оставьте отзыв в разделе «Брони» после завершения проживания', 409)
  },

  async getByLandlord(landlordId: string) {
    const reviews = await reviewRepository.findByLandlord(landlordId)
    const summary = await reviewRepository.getRatingSummary(landlordId)
    return { reviews, ...summary }
  },
}
