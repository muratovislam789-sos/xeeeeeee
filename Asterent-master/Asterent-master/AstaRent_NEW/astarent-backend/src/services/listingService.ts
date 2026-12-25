import { listingRepository } from '../repositories/listingRepository'
import { viewHistoryService } from './viewHistoryService'
import { ListingFilters } from '../models/Listing'
import { AppError } from './authService'

function validateListing(dto: any) {
  if (dto.complexName !== undefined) {
    if (typeof dto.complexName !== 'string' || dto.complexName.trim().length > 120)
      throw new AppError('Проверьте название ЖК')
    dto.complexName =
      dto.complexName
        .trim()
        .replace(/^(?:жк|тк|complex)\s+/iu, '')
        .replace(/\s+/g, ' ') || null
  }
  if (!Number.isSafeInteger(Number(dto.price)) || Number(dto.price) < 1 || Number(dto.price) > 2147483647)
    throw new AppError('Укажите целую положительную цену')
  if (dto.latitude === undefined && dto.longitude === undefined) return
  if (dto.latitude === '' && dto.longitude === '') {
    dto.latitude = dto.longitude = null
    return
  }
  for (const [field, bound] of [
    ['latitude', 90],
    ['longitude', 180],
  ] as const) {
    const value = dto[field]
    if (
      value == null ||
      !String(value).trim() ||
      !Number.isFinite(Number(value)) ||
      Math.abs(Number(value)) > bound
    )
      throw new AppError('Укажите корректную точку на карте')
    dto[field] = Number(value)
  }
}

export const listingService = {
  async getAll(filters: ListingFilters, userId?: string) {
    return listingRepository.findAll(filters, userId)
  },

  async getById(id: string, userId?: string) {
    const listing = await listingRepository.findById(id, userId)
    if (!listing) {
      throw new AppError('Объявление не найдено', 404)
    }
    // Записываем в историю просмотров, только если пользователь авторизован
    if (userId) {
      await viewHistoryService.recordView(userId, id)
    }
    return listing
  },

  async getMyListings(landlordId: string) {
    return listingRepository.findByLandlord(landlordId)
  },

  async create(landlordId: string, dto: any, photos: string[]) {
    if (!dto.title || !dto.price || !dto.district || !dto.address || !dto.area) {
      throw new AppError('Заполните все обязательные поля')
    }
    if (Number(dto.depositAmount || 0) < 0 || !Number.isFinite(Number(dto.depositAmount || 0))) {
      throw new AppError('Залог должен быть неотрицательным числом')
    }
    validateListing(dto)
    return listingRepository.create(landlordId, dto, photos)
  },

  async update(listingId: string, userId: string, dto: any, newPhotos?: string[]) {
    const existing = await listingRepository.findById(listingId, userId)
    if (!existing) {
      throw new AppError('Объявление не найдено', 404)
    }
    if (existing.landlord.id !== userId) {
      throw new AppError('Нет прав на редактирование', 403)
    }
    if (
      dto.depositAmount !== undefined &&
      (Number(dto.depositAmount) < 0 || !Number.isFinite(Number(dto.depositAmount)))
    ) {
      throw new AppError('Залог должен быть неотрицательным числом')
    }
    validateListing(dto)
    let photos = newPhotos
    if (dto.photoOrder !== undefined) {
      let order: unknown
      try {
        order = JSON.parse(dto.photoOrder)
      } catch {
        throw new AppError('Проверьте порядок фотографий')
      }
      if (!Array.isArray(order) || order.length > 10) throw new AppError('Можно сохранить до 10 фотографий')
      const originals = new Set<string>(existing.photos)
      const uploads = newPhotos || []
      const used = new Set<number>()
      photos = order.map((entry) => {
        if (typeof entry === 'string' && originals.delete(entry)) return entry
        if (Number.isInteger(entry) && entry >= 0 && entry < uploads.length && !used.has(entry)) {
          used.add(entry)
          return uploads[entry]
        }
        throw new AppError('Список фотографий изменился. Обновите страницу и повторите попытку.', 409)
      })
      if (used.size !== uploads.length) throw new AppError('Проверьте загрузку фотографий')
    }
    return listingRepository.update(listingId, dto, photos)
  },

  async delete(listingId: string, userId: string) {
    const existing = await listingRepository.findById(listingId, userId)
    if (!existing) {
      throw new AppError('Объявление не найдено', 404)
    }
    if (existing.landlord.id !== userId) {
      throw new AppError('Нет прав на удаление', 403)
    }
    await listingRepository.delete(listingId)
  },

  async getFavorites(userId: string) {
    return listingRepository.findFavorites(userId)
  },

  async toggleFavorite(userId: string, listingId: string) {
    return listingRepository.toggleFavorite(userId, listingId)
  },
}
