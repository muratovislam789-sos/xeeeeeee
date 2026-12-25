import { Response } from 'express'
import { listingService } from '../services/listingService'
import { AppError } from '../services/authService'
import { sendSuccess, sendError } from '../utils/response'

function uploadedPhotos(req: any): string[] {
  const paths = (req.files || []).map((file: Express.Multer.File) => file.path).filter(Boolean)
  const expected = req.body.photoCount
  if (expected !== undefined && Number(expected) !== paths.length)
    throw new AppError('Не все фото загрузились. Выберите файлы ещё раз и повторите сохранение.')
  return paths
}

export const listingController = {
  async getAll(req: any, res: Response) {
    try {
      const { startDate, endDate } = req.query
      if (startDate || endDate) {
        const valid = (v: unknown) =>
          typeof v === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(v) &&
          Number.isFinite(Date.parse(v)) &&
          new Date(v).toISOString().slice(0, 10) === v
        if (!valid(startDate) || !valid(endDate) || startDate >= endDate)
          return sendError(res, 'Проверьте даты заезда и выезда', 400)
      }
      const result = await listingService.getAll(req.query, req.userId)
      return sendSuccess(res, result)
    } catch (err) {
      console.error(err)
      return sendError(res, 'Внутренняя ошибка сервера', 500)
    }
  },

  async getById(req: any, res: Response) {
    try {
      const listing = await listingService.getById(req.params.id, req.userId)
      return sendSuccess(res, listing)
    } catch (err) {
      if (err instanceof AppError) return sendError(res, err.message, err.statusCode)
      console.error(err)
      return sendError(res, 'Внутренняя ошибка сервера', 500)
    }
  },

  async getMyListings(req: any, res: Response) {
    try {
      const listings = await listingService.getMyListings(req.userId)
      return sendSuccess(res, listings)
    } catch (err) {
      console.error(err)
      return sendError(res, 'Внутренняя ошибка сервера', 500)
    }
  },

  async create(req: any, res: Response) {
    try {
      const photos = uploadedPhotos(req)
      const listing = await listingService.create(req.userId, req.body, photos)
      return sendSuccess(res, listing, 201)
    } catch (err) {
      if (err instanceof AppError) return sendError(res, err.message, err.statusCode)
      console.error(err)
      return sendError(res, 'Внутренняя ошибка сервера', 500)
    }
  },

  async update(req: any, res: Response) {
    try {
      const newPhotos = uploadedPhotos(req)
      const listing = await listingService.update(
        req.params.id,
        req.userId,
        req.body,
        newPhotos.length > 0 ? newPhotos : undefined,
      )
      return sendSuccess(res, listing)
    } catch (err) {
      if (err instanceof AppError) return sendError(res, err.message, err.statusCode)
      console.error(err)
      return sendError(res, 'Внутренняя ошибка сервера', 500)
    }
  },

  async delete(req: any, res: Response) {
    try {
      await listingService.delete(req.params.id, req.userId)
      return sendSuccess(res, null, 200, 'Удалено')
    } catch (err) {
      if (err instanceof AppError) return sendError(res, err.message, err.statusCode)
      console.error(err)
      return sendError(res, 'Внутренняя ошибка сервера', 500)
    }
  },

  async getFavorites(req: any, res: Response) {
    try {
      const listings = await listingService.getFavorites(req.userId)
      return sendSuccess(res, listings)
    } catch (err) {
      console.error(err)
      return sendError(res, 'Внутренняя ошибка сервера', 500)
    }
  },

  async toggleFavorite(req: any, res: Response) {
    try {
      const isFavorited = await listingService.toggleFavorite(req.userId, req.params.id)
      return sendSuccess(res, { isFavorited })
    } catch (err) {
      console.error(err)
      return sendError(res, 'Внутренняя ошибка сервера', 500)
    }
  },
}
