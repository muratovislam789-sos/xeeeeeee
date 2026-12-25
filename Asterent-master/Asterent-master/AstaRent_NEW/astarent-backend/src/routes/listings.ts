import { dataPath, searchPlaces } from '../services/addresses'
import { sendSuccess } from '../utils/response'
import { listingRepository } from '../repositories/listingRepository'
import { Router } from 'express'
import { listingController } from '../controllers/listingController'
import { authenticate, optionalAuthenticate, requireRole } from '../middleware/auth'
import { listingUpload } from '../middleware/listingUpload'

const router = Router()
router.get('/', optionalAuthenticate, listingController.getAll)
router.get('/addresses', async (req, res, next) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : ''
    const places = searchPlaces(q)
    const complexes = req.query.complexes === '1' ? await listingRepository.suggestComplexes(q) : []
    return sendSuccess(res, [...complexes, ...places])
  } catch (error) {
    next(error)
  }
})
router.get('/addresses/data', (_req, res) => res.download(dataPath, 'addresses.json.gz'))
router.get('/my', authenticate, requireRole('landlord'), listingController.getMyListings)
router.get('/favorites', authenticate, listingController.getFavorites)
router.get('/:id', optionalAuthenticate, listingController.getById)
router.post('/', authenticate, requireRole('landlord'), listingUpload, listingController.create)
router.put('/:id', authenticate, requireRole('landlord'), listingUpload, listingController.update)
router.delete('/:id', authenticate, requireRole('landlord'), listingController.delete)
router.post('/:id/favorite', authenticate, listingController.toggleFavorite)
export default router
