import bcrypt from 'bcryptjs'
import type { LoginDto, LoginResponse, SessionTokens, UserPublic } from '@caixalertas/types'
import { config } from '../../config'
import { AppError } from '../../middleware/errorHandler.middleware'
import { logger } from '../../utils/logger'
import { signAccessToken } from '../../utils/jwt'
import type { SessionService } from '../sessions/session.service'
import { UserModel } from '../users/user.model'

// Se compara también cuando el usuario no existe, para que el tiempo de respuesta no lo delate
const dummyHash = bcrypt.hash('usuario-inexistente', config.auth.bcryptRounds)

const invalidCredentials = () =>
  new AppError(401, 'UNAUTHORIZED', 'Credenciales incorrectas o cuenta bloqueada temporalmente')

export class AuthService {
  constructor(private readonly sessions: SessionService) {}

  async login(dto: LoginDto): Promise<LoginResponse> {
    const user = await UserModel.findOne({ email: dto.email }).select('+passwordHash')
    if (!user || !user.isActive || user.isLocked()) {
      await bcrypt.compare(dto.password, await dummyHash)
      throw invalidCredentials()
    }
    if (!(await user.comparePassword(dto.password))) {
      await user.incrementLoginAttempts()
      logger.warn('Intento de acceso fallido', { userId: user.id })
      throw invalidCredentials()
    }
    await user.resetLoginAttempts()

    const userId = user.id
    const { sessionId, refreshToken } = await this.sessions.create(userId)
    return {
      user: user.toJSON() as unknown as UserPublic,
      ...this.accessToken(userId, sessionId),
      refreshToken,
    }
  }

  async refresh(refreshToken: string): Promise<SessionTokens> {
    const session = await this.sessions.rotate(refreshToken)
    if (!(await UserModel.exists({ _id: session.userId, isActive: true }))) {
      await this.sessions.revokeAllForUser(session.userId)
      throw new AppError(401, 'UNAUTHORIZED', 'Sesión no válida o caducada')
    }
    return {
      ...this.accessToken(session.userId, session.sessionId),
      ...(session.refreshToken ? { refreshToken: session.refreshToken } : {}),
    }
  }

  async logout(sessionId: string): Promise<void> {
    await this.sessions.revoke(sessionId)
  }

  async getProfile(userId: string) {
    const user = await UserModel.findById(userId)
    if (!user) throw new AppError(404, 'NOT_FOUND', 'Usuario no encontrado')
    return user.toJSON()
  }

  private accessToken(userId: string, sessionId: string) {
    return {
      accessToken: signAccessToken({ userId, sessionId }),
      expiresIn: config.auth.accessTokenSeconds,
    }
  }
}
