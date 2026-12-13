import { Router } from 'express'
import { storeSettingUpdateSchema } from '../lib/schemas.js'
import { validate } from '../middleware/validate.js'
import { requireAdmin } from '../middleware/auth.js'
import * as settingsController from '../controllers/settingsController.js'

const router = Router()

router.get('/', settingsController.getSettings)
router.put('/', requireAdmin, validate(storeSettingUpdateSchema), settingsController.updateSettings)

export default router
