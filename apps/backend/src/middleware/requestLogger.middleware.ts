import { randomUUID } from 'node:crypto'
import type { Request, Response, NextFunction } from 'express'
import { logger } from '../utils/logger'

/** Registra método, ruta y resultado. Omite la query: puede contener datos personales. */
export const requestLogger = (req: Request, res: Response, next: NextFunction): void => {
  const requestId = randomUUID()
  const start = performance.now()
  const path = req.originalUrl.split('?')[0]
  res.setHeader('X-Request-Id', requestId)
  res.on('finish', () => {
    logger.http('request', {
      requestId,
      method: req.method,
      path,
      status: res.statusCode,
      ms: Math.round(performance.now() - start),
      userId: req.user?.id,
    })
  })
  next()
}
