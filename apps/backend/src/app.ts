import compression from 'compression'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import mongoose from 'mongoose'
import { CLIENT_PLATFORM_HEADER } from '@caixalertas/types'
import { config } from './config'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.middleware'
import { globalRateLimiter } from './middleware/rateLimiter.middleware'
import { requestLogger } from './middleware/requestLogger.middleware'
import authRoutes from './modules/auth/auth.routes'
import estructuraRoutes from './modules/estructura/estructura.routes'
import incidentRoutes from './modules/incidents/incident.routes'
import notificationRoutes from './modules/notifications/notification.routes'
import userRoutes from './modules/users/user.routes'

const app = express()

// Número exacto de proxies delante: confiar en todos permitiría falsear la IP
app.set('trust proxy', config.server.trustProxyHops)

app.use(requestLogger)
app.use(helmet())
app.use(
  cors({
    origin: [...config.cors.origins],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', CLIENT_PLATFORM_HEADER],
    maxAge: 600,
  }),
)

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', env: config.env })
})
app.get('/ready', (_req, res) => {
  const isReady = mongoose.connection.readyState === mongoose.ConnectionStates.connected
  res.status(isReady ? 200 : 503).json({ status: isReady ? 'ok' : 'unavailable' })
})

app.use(globalRateLimiter)
app.use(express.json({ limit: '100kb' }))
app.use(compression())

const api = express.Router()
api.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store')
  next()
})
api.use('/auth', authRoutes)
api.use('/incidents', incidentRoutes)
api.use('/users', userRoutes)
api.use('/estructura', estructuraRoutes)
api.use('/notifications', notificationRoutes)
app.use(config.server.apiPrefix, api)

app.use(notFoundHandler)
app.use(errorHandler)

export default app
