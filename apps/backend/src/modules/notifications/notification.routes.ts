import { Router } from 'express'
import Joi from 'joi'
import type { MarkReadDto, NotificationFilters } from '@caixalertas/types'
import { authenticate, currentUser } from '../../middleware/auth.middleware'
import { sendNoContent, sendSuccess } from '../../utils/responses'
import { objectId, parse } from '../../utils/validation'
import { sessionService } from '../sessions/session.service'
import { NotificationService } from './notification.service'

const router = Router()
const service = new NotificationService(sessionService)

const listSchema = Joi.object<NotificationFilters>({
  isRead: Joi.boolean(),
  type: Joi.string().max(50),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
})
const markReadSchema = Joi.object<MarkReadDto>({
  notificationIds: Joi.array().items(objectId()).min(1).max(100).required(),
})
const pushTokenSchema = Joi.object<{ token: string }>({
  token: Joi.string().trim().min(1).max(4096).required(),
})

router.use(authenticate)

router.get('/', async (req, res) => {
  sendSuccess(res, await service.listForUser(currentUser(req).id, parse(listSchema, req.query)))
})

router.get('/unread-count', async (req, res) => {
  sendSuccess(res, { count: await service.getUnreadCount(currentUser(req).id) })
})

router.post('/mark-read', async (req, res) => {
  const { notificationIds } = parse(markReadSchema, req.body)
  await service.markRead(currentUser(req).id, notificationIds)
  sendNoContent(res)
})

router.post('/mark-all-read', async (req, res) => {
  await service.markAllRead(currentUser(req).id)
  sendNoContent(res)
})

// El dispositivo queda ligado a la sesión: al cerrarla deja de recibir avisos
router.put('/push-token', async (req, res) => {
  const { token } = parse(pushTokenSchema, req.body)
  await sessionService.setPushToken(currentUser(req).sessionId, token)
  sendNoContent(res)
})

export default router
