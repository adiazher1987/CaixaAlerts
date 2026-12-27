import type { Response } from 'express'
import type { ApiResponse, ApiError } from '@caixalertas/types'

export const sendSuccess = <T>(
  res: Response,
  data: T,
  statusCode = 200,
  message?: string,
): Response => {
  const body: ApiResponse<T> = { success: true, data, statusCode, message }
  return res.status(statusCode).json(body)
}

export const sendCreated = <T>(res: Response, data: T, message?: string): Response => {
  return sendSuccess(res, data, 201, message)
}

export const sendNoContent = (res: Response): Response => {
  return res.status(204).send()
}

export const sendError = (
  res: Response,
  error: string,
  message: string,
  statusCode: number,
  details?: Record<string, string[]>,
): Response => {
  const body: ApiError = { success: false, error, message, statusCode, details }
  return res.status(statusCode).json(body)
}

export const sendInternalError = (res: Response, message = 'Internal server error'): Response =>
  sendError(res, 'INTERNAL_SERVER_ERROR', message, 500)
