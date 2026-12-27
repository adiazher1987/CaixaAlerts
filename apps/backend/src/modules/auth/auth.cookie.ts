import type { CookieOptions, Request, Response } from 'express'
import { CLIENT_PLATFORM_HEADER } from '@caixalertas/types'
import { config } from '../../config'

const COOKIE_NAME = 'ca_refresh'

const options: CookieOptions = {
  httpOnly: true,
  secure: config.isDeployed,
  sameSite: 'strict',
  path: `${config.server.apiPrefix}/auth`,
}

/**
 * La cabecera propia obliga al navegador a pasar por CORS, así que otra web no puede
 * usar la cookie. Es la protección CSRF, junto con SameSite=Strict.
 */
export const isWebClient = (req: Request): boolean => req.get(CLIENT_PLATFORM_HEADER) === 'web'

export const readRefreshCookie = (req: Request): string | undefined =>
  req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${COOKIE_NAME}=`))
    ?.slice(COOKIE_NAME.length + 1)

export const setRefreshCookie = (res: Response, refreshToken: string): void => {
  res.cookie(COOKIE_NAME, refreshToken, {
    ...options,
    maxAge: config.auth.sessionIdleDays * 86_400_000,
  })
}

export const clearRefreshCookie = (res: Response): void => {
  res.clearCookie(COOKIE_NAME, options)
}
