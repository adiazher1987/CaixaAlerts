import type {
  NotificationData,
  NotificationFilters,
  NotificationType,
  PaginatedResult,
} from '@caixalertas/types'
import type { Types } from 'mongoose'
import { logger } from '../../utils/logger'
import type { SessionService } from '../sessions/session.service'
import { isPushEnabled, sendPush } from './firebase.service'
import { NotificationModel, type INotificationDocument } from './notification.model'

const MAX_ATTEMPTS = 5
const FIRST_RETRY_MS = 15_000
/** Tiempo reservado para un envío: si el proceso muere, otro lo retoma después. */
const LEASE_MS = 60_000
const CONCURRENCY = 5

export interface Notice {
  id: Types.ObjectId
  userIds: Types.ObjectId[]
  type: NotificationType
  title: string
  body: string
  data: NotificationData
}

export class NotificationService {
  constructor(
    private readonly sessions: SessionService,
    private readonly push = { isEnabled: isPushEnabled, send: sendPush },
  ) {}

  /**
   * Guarda el aviso de cada persona y después lo envía al móvil, sin hacer esperar a quien actúa.
   * Se puede repetir con el mismo `id`: no duplica avisos.
   */
  async notify({ id, userIds, ...content }: Notice): Promise<void> {
    if (userIds.length === 0) return
    const status = this.push.isEnabled() ? 'pending' : 'disabled'
    const push = { status, attempts: 0, nextAttemptAt: new Date() } as const
    await NotificationModel.bulkWrite(
      userIds.map((userId) => ({
        updateOne: {
          filter: { noticeId: id, userId },
          update: { $setOnInsert: { ...content, push, isRead: false } },
          upsert: true,
        },
      })),
    )
    if (status === 'pending') {
      this.deliverPending().catch((error: unknown) => {
        logger.error('Error al enviar avisos', { message: String(error) })
      })
    }
  }

  /** Envía lo pendiente. Lo llama cada aviso nuevo y, para los reintentos, `jobs.ts`. */
  async deliverPending(): Promise<void> {
    const worker = async (): Promise<void> => {
      for (let next = await this.claim(); next; next = await this.claim()) await this.deliver(next)
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, worker))
  }

  /** Reserva un aviso de forma atómica: dos instancias nunca envían el mismo. */
  private async claim(): Promise<INotificationDocument | null> {
    const now = Date.now()
    return NotificationModel.findOneAndUpdate(
      { 'push.status': 'pending', 'push.nextAttemptAt': { $lte: new Date(now) } },
      { $inc: { 'push.attempts': 1 }, $set: { 'push.nextAttemptAt': new Date(now + LEASE_MS) } },
      { sort: { _id: 1 }, returnDocument: 'after' },
    )
  }

  private async deliver(notification: INotificationDocument): Promise<void> {
    const { attempts } = notification.push
    const finish = (push: Record<string, unknown>) =>
      NotificationModel.updateOne({ _id: notification._id }, { $set: push })

    const tokens = await this.sessions.getPushTokens(notification.userId.toString())
    if (tokens.length === 0) {
      await finish({ 'push.status': 'no_device' })
      return
    }
    const result = await this.push
      .send(tokens, {
        title: notification.title,
        body: notification.body,
        data: this.serializeData(notification.data ?? {}),
      })
      .catch((error: unknown) => {
        logger.warn('Firebase no disponible', { message: String(error) })
        return { delivered: 0, failed: tokens.length, invalid: [] }
      })
    if (result.invalid.length > 0) await this.sessions.removePushTokens(result.invalid)

    if (result.delivered > 0) await finish({ 'push.status': 'sent' })
    else if (result.failed === 0) await finish({ 'push.status': 'no_device' })
    else if (attempts >= MAX_ATTEMPTS) await finish({ 'push.status': 'failed' })
    else {
      const delay = FIRST_RETRY_MS * 2 ** (attempts - 1)
      await finish({ 'push.nextAttemptAt': new Date(Date.now() + delay) })
    }
  }

  async listForUser(
    userId: string,
    filters: NotificationFilters,
  ): Promise<PaginatedResult<INotificationDocument>> {
    const { page = 1, limit = 20, isRead, type } = filters
    const query: Record<string, unknown> = { userId }
    if (isRead !== undefined) query['isRead'] = isRead
    if (type) query['type'] = type

    const skip = (page - 1) * limit
    const [data, total] = await Promise.all([
      NotificationModel.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      NotificationModel.countDocuments(query),
    ])

    const totalPages = Math.ceil(total / limit)
    return {
      data,
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    }
  }

  async getUnreadCount(userId: string): Promise<number> {
    return NotificationModel.countDocuments({ userId, isRead: false })
  }

  async markRead(userId: string, notificationIds: string[]): Promise<void> {
    await NotificationModel.updateMany(
      { _id: { $in: notificationIds }, userId },
      { $set: { isRead: true, readAt: new Date() } },
    )
  }

  async markAllRead(userId: string): Promise<void> {
    await NotificationModel.updateMany(
      { userId, isRead: false },
      { $set: { isRead: true, readAt: new Date() } },
    )
  }

  // FCM solo acepta valores string en el campo data
  private serializeData(data: NotificationData): Record<string, string> {
    return Object.fromEntries(
      Object.entries(data)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, String(v)]),
    )
  }
}
