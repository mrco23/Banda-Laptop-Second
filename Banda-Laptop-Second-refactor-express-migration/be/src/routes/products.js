import { Router } from 'express'
import multer from 'multer'
import {
  listProductsQuerySchema,
  reorderImagesSchema,
  unitCreateSchema,
  unitUpdateSchema,
} from '../lib/schemas.js'
import { validate } from '../middleware/validate.js'
import { requireAdmin } from '../middleware/auth.js'
import { MAX_FILE_SIZE_BYTES } from '../services/storageService.js'
import * as productController from '../controllers/productController.js'
import * as productImageController from '../controllers/productImageController.js'

const router = Router()
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 20 },
})

// Public catalog
router.get('/', validate(listProductsQuerySchema, 'query'), productController.listProducts)
router.get('/:unitCode', productController.getProduct)

// Admin CRUD
router.post('/', requireAdmin, validate(unitCreateSchema), productController.createProduct)
router.put('/:unitCode', requireAdmin, validate(unitUpdateSchema), productController.updateProduct)
router.delete('/:unitCode', requireAdmin, productController.deleteProduct)

// Admin product images
router.post('/:unitCode/images', requireAdmin, upload.array('files'), productImageController.uploadImages)
router.put(
  '/:unitCode/images/reorder',
  requireAdmin,
  validate(reorderImagesSchema),
  productImageController.reorderImages,
)
router.delete('/:unitCode/images/:imageId', requireAdmin, productImageController.deleteImage)

export default router
