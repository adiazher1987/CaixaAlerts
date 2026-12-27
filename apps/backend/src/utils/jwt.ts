import jwt from 'jsonwebtoken'
import { config } from '../config'

/** El token solo identifica la sesión. Rol y grupo se leen siempre de la base de datos. */
export interface AccessTokenClaims {
  userId: string
  sessionId: string
}

const { accessSecret, accessTokenSeconds, issuer, audience } = config.auth

export const signAccessToken = ({ userId, sessionId }: AccessTokenClaims): string =>
  jwt.sign({ sid: sessionId }, accessSecret, {
    algorithm: 'HS256',
    subject: userId,
    expiresIn: accessTokenSeconds,
    issuer,
    audience,
  })

export const verifyAccessToken = (token: string): AccessTokenClaims => {
  const payload = jwt.verify(token, accessSecret, { algorithms: ['HS256'], issuer, audience })
  if (typeof payload === 'string' || !payload.sub || typeof payload['sid'] !== 'string') {
    throw new Error('Token sin sesión')
  }
  return { userId: payload.sub, sessionId: payload['sid'] }
}
