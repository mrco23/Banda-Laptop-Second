import express from 'express'
import cors from 'cors'
import { config } from './config/env.js'
import authRouter from './routes/auth.js'
import productsRouter from './routes/products.js'
import settingsRouter from './routes/settings.js'
import chatRouter from './routes/chat.js'
import { errorHandler, notFound } from './middleware/errorHandler.js'

const app = express()

app.use(cors({ origin: config.frontendUrls, credentials: true }))
app.use(express.json())

app.get('/', (req, res) => {
  res.json({ status: 'ok', service: 'Banda Laptop Second API' })
})

// All resources are versioned under /api/v1.
const apiV1 = express.Router()
apiV1.use('/auth', authRouter)
apiV1.use('/products', productsRouter)
apiV1.use('/settings', settingsRouter)
apiV1.use('/chat', chatRouter)
app.use('/api/v1', apiV1)

app.use(notFound)
app.use(errorHandler)

export default app
