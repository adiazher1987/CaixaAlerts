import { Router, type Request, type Response } from 'express'
import Joi from 'joi'
import type { LoginDto, SessionTokens } from '@caixalertas/types'
import { authenticate, currentUser } from '../../middleware/auth.middleware'
import { AppError } from '../../middleware/errorHandler.middleware'
import { createAuthRateLimiter } from '../../middleware/rateLimiter.middleware'
import { sendNoContent, sendSuccess } from '../../utils/responses'
import { parse } from '../../utils/validation'
import { sessionService } from '../sessions/session.service'
import {
  clearRefreshCookie,
  isWebClient,
  readRefreshCookie,
  setRefreshCookie,
} from './auth.cookie'
import { AuthService } from './auth.service'

const router = Router()
const service = new AuthService(sessionService)

const loginSchema = Joi.object<LoginDto>({
  email: Joi.string().email().lowercase().max(254).required(),
  password: Joi.string().min(1).max(200).required(),
})
const refreshSchema = Joi.object<{ refreshToken: string }>({
  refreshToken: Joi.string().max(200).required(),
})

/** En web el refresh token sale en la cookie y nunca en el cuerpo de la respuesta. */
const sendTokens = <T extends SessionTokens>(req: Request, res: Response, tokens: T): void => {
  if (!isWebClient(req)) {
    sendSuccess(res, tokens)
    return
  }
  const { refreshToken, ...body } = tokens
  if (refreshToken) setRefreshCookie(res, refreshToken)
  sendSuccess(res, body)
}

router.post('/login', createAuthRateLimiter(20), async (req, res) => {
  sendTokens(req, res, await service.login(parse(loginSchema, req.body)))
})

router.post('/refresh', createAuthRateLimiter(60), async (req, res) => {
  const refreshToken = isWebClient(req)
    ? readRefreshCookie(req)
    : parse(refreshSchema, req.body).refreshToken
  if (!refreshToken) throw new AppError(401, 'UNAUTHORIZED', 'No hay sesión iniciada')
  sendTokens(req, res, await service.refresh(refreshToken))
})

router.post('/logout', authenticate, async (req, res) => {
  await service.logout(currentUser(req).sessionId)
  clearRefreshCookie(res)
  sendNoContent(res)
})

router.get('/me', authenticate, async (req, res) => {
  sendSuccess(res, await service.getProfile(currentUser(req).id))
})

export default router
