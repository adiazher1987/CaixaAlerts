import type { Request, Response, NextFunction } from 'express'
import { logger } from '../utils/logger'
import { sendError, sendInternalError } from '../utils/responses'

export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly error: string,
    message: string,
    public readonly details?: Record<string, string[]>,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

interface KnownError extends Error {
  status?: number
  code?: number
}

export const errorHandler = (
  err: KnownError,
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  if (res.headersSent) {
    next(err)
  } else if (err instanceof AppError) {
    sendError(res, err.error, err.message, err.statusCode, err.details)
  } else if (err.name === 'ValidationError' || err.name === 'CastError') {
    sendError(res, 'BAD_REQUEST', 'Datos no válidos', 400)
  } else if (err.code === 11000) {
    sendError(res, 'CONFLICT', 'Ya existe un registro con esos datos', 409)
  } else if (err.status && err.status >= 400 && err.status < 500) {
    // JSON mal formado, cuerpo demasiado grande, etc.
    sendError(res, 'BAD_REQUEST', 'Petición no válida', err.status)
  } else {
    logger.error('Error no controlado', { message: err.message, stack: err.stack, path: req.path })
    sendInternalError(res)
  }
}

export const notFoundHandler = (_req: Request, res: Response): void => {
  sendError(res, 'NOT_FOUND', 'Ruta no encontrada', 404)
}
