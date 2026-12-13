import { Router } from 'express'
import { chatRequestSchema } from '../lib/schemas.js'
import { validate } from '../middleware/validate.js'
import * as chatController from '../controllers/chatController.js'

const router = Router()

router.post('/', validate(chatRequestSchema), chatController.chat)

export default router
