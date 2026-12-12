import { Router } from 'express'
import { adminLoginSchema } from '../lib/schemas.js'
import { validate } from '../middleware/validate.js'
import { requireAdmin } from '../middleware/auth.js'
import * as authController from '../controllers/authController.js'

const router = Router()

router.post('/login', validate(adminLoginSchema), authController.login)
router.get('/me', requireAdmin, authController.getMe)

export default router
