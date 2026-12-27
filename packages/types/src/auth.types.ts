import type { UserPublic } from './user.types'

// Cliente que abre la sesión. En web el refresh token viaja solo en una cookie HttpOnly.
export const CLIENT_PLATFORM_HEADER = 'X-Client-Platform'
export type ClientPlatform = 'web' | 'native'

export interface LoginDto {
  email: string
  password: string
}

export interface SessionTokens {
  accessToken: string
  expiresIn: number // Segundos
  /** Solo en apps nativas, y solo cuando se ha emitido uno nuevo. */
  refreshToken?: string
}

export interface LoginResponse extends SessionTokens {
  user: UserPublic
}

// ─── Respuestas de API genéricas ──────────────────────────────────────────────
export interface ApiResponse<T = undefined> {
  success: boolean
  data?: T
  message?: string
  error?: string
  statusCode: number
}

export interface ApiError {
  success: false
  error: string
  message: string
  statusCode: number
  details?: Record<string, string[]>   // Errores de validación por campo
}
