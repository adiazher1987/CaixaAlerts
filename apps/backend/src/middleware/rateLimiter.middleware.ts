import { rateLimit } from 'express-rate-limit'
import { config } from '../config'

const message = {
  success: false,
  error: 'TOO_MANY_REQUESTS',
  message: 'Demasiadas peticiones. Inténtalo más tarde.',
  statusCode: 429,
}

// Contadores en memoria: válidos con una instancia. Con varias hace falta un almacén compartido.
export const globalRateLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  limit: config.rateLimit.maxRequests,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message,
})

/** Solo cuenta intentos fallidos: una oficina entera puede compartir la misma IP. */
export const createAuthRateLimiter = (limit: number) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message,
  })
