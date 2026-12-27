import type { Request, Response, NextFunction } from 'express'
import type { UserRole } from '@caixalertas/types'
import { sessionService } from '../modules/sessions/session.service'
import { UserModel } from '../modules/users/user.model'
import { verifyAccessToken, type AccessTokenClaims } from '../utils/jwt'
import { AppError } from './errorHandler.middleware'

export interface AuthUser {
  id: string
  sessionId: string
  email: string
  name: string
  role: UserRole
  groupId?: string
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- forma oficial de ampliar Express
  namespace Express {
    interface Request {
      user?: AuthUser
    }
  }
}

const unauthorized = () => new AppError(401, 'UNAUTHORIZED', 'Sesión no válida o caducada')

const readClaims = (req: Request): AccessTokenClaims => {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) throw unauthorized()
  try {
    return verifyAccessToken(header.slice(7))
  } catch {
    throw unauthorized()
  }
}

/** Comprueba en cada petición que la sesión sigue viva y lee el rol actual del usuario. */
export const authenticate = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const { userId, sessionId } = readClaims(req)
  const [isActive, user] = await Promise.all([
    sessionService.isActive(sessionId, userId),
    UserModel.findOne({ _id: userId, isActive: true }),
  ])
  if (!isActive || !user) throw unauthorized()

  const groupId = user.groupId?.toString()
  req.user = {
    id: userId,
    sessionId,
    email: user.email,
    name: user.name,
    role: user.role,
    ...(groupId ? { groupId } : {}),
  }
  next()
}

/** Usuario autenticado. Lanza 401 si la ruta olvidó `authenticate`. */
export const currentUser = (req: Request): AuthUser => {
  if (!req.user) throw unauthorized()
  return req.user
}

export const authorize =
  (...roles: UserRole[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!roles.includes(currentUser(req).role)) {
      throw new AppError(403, 'FORBIDDEN', 'No tienes permiso para esta acción')
    }
    next()
  }
