import { createHash, randomBytes } from 'node:crypto'
import { config } from '../../config'
import { AppError } from '../../middleware/errorHandler.middleware'
import { logger } from '../../utils/logger'
import { SessionModel } from './session.model'

const DAY_MS = 86_400_000
/** Margen para dos renovaciones simultáneas, por ejemplo dos pestañas del navegador. */
const REUSE_GRACE_MS = 30_000

const hash = (value: string): string => createHash('sha256').update(value).digest('hex')
const newSecret = (): string => randomBytes(32).toString('base64url')
const invalidSession = () => new AppError(401, 'UNAUTHORIZED', 'Sesión no válida o caducada')

export interface RefreshedSession {
  userId: string
  sessionId: string
  /** Ausente si otra petición simultánea ya entregó el token nuevo. */
  refreshToken?: string
}

export class SessionService {
  async create(userId: string): Promise<{ sessionId: string; refreshToken: string }> {
    const secret = newSecret()
    const now = Date.now()
    const session = await SessionModel.create({
      userId,
      tokenHash: hash(secret),
      rotatedAt: new Date(now),
      expiresAt: new Date(
        now + Math.min(config.auth.sessionIdleDays, config.auth.sessionMaxDays) * DAY_MS,
      ),
      absoluteExpiresAt: new Date(now + config.auth.sessionMaxDays * DAY_MS),
    })
    return { sessionId: session.id, refreshToken: `${session.id}.${secret}` }
  }

  /** Cada refresh token sirve una vez. Reutilizar uno antiguo indica robo y cierra la sesión. */
  async rotate(refreshToken: string): Promise<RefreshedSession> {
    const [sessionId, secret] = refreshToken.split('.')
    if (!sessionId || !secret || !/^[a-f\d]{24}$/.test(sessionId)) throw invalidSession()

    const session = await SessionModel.findOne({ _id: sessionId, expiresAt: { $gt: new Date() } })
    if (!session) throw invalidSession()

    const userId = session.userId.toString()
    const presented = hash(secret)
    const now = Date.now()
    const next = newSecret()
    const idleLimit = now + config.auth.sessionIdleDays * DAY_MS

    // Atómico: solo una petición puede cambiar el token vigente
    const rotated = await SessionModel.updateOne(
      { _id: sessionId, tokenHash: presented },
      {
        $set: {
          tokenHash: hash(next),
          previousTokenHash: presented,
          rotatedAt: new Date(now),
          expiresAt: new Date(Math.min(idleLimit, session.absoluteExpiresAt.getTime())),
        },
      },
    )
    if (rotated.modifiedCount === 1) {
      return { userId, sessionId, refreshToken: `${sessionId}.${next}` }
    }

    const concurrent = await SessionModel.exists({
      _id: sessionId,
      previousTokenHash: presented,
      rotatedAt: { $gt: new Date(now - REUSE_GRACE_MS) },
    })
    if (concurrent) return { userId, sessionId }

    await this.revoke(sessionId)
    logger.warn('Refresh token reutilizado: sesión revocada', { userId, sessionId })
    throw invalidSession()
  }

  async isActive(sessionId: string, userId: string): Promise<boolean> {
    const found = await SessionModel.exists({
      _id: sessionId,
      userId,
      expiresAt: { $gt: new Date() },
    })
    return found !== null
  }

  async revoke(sessionId: string): Promise<void> {
    await SessionModel.deleteOne({ _id: sessionId })
  }

  async revokeAllForUser(userId: string): Promise<void> {
    await SessionModel.deleteMany({ userId })
  }

  async setPushToken(sessionId: string, pushToken: string): Promise<void> {
    // Un dispositivo pertenece solo a la última sesión que lo registró
    await SessionModel.updateMany(
      { pushToken, _id: { $ne: sessionId } },
      { $unset: { pushToken: 1 } },
    )
    await SessionModel.updateOne({ _id: sessionId }, { $set: { pushToken } })
  }

  async removePushTokens(pushTokens: string[]): Promise<void> {
    await SessionModel.updateMany({ pushToken: { $in: pushTokens } }, { $unset: { pushToken: 1 } })
  }

  async getPushTokens(userId: string): Promise<string[]> {
    const sessions = await SessionModel.find({
      userId,
      pushToken: { $exists: true },
      expiresAt: { $gt: new Date() },
    }).select('pushToken')
    return sessions.flatMap((session) => session.pushToken ?? [])
  }
}

export const sessionService = new SessionService()
