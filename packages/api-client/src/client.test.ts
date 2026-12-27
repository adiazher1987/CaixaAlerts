import { describe, expect, it, jest } from '@jest/globals'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import type { SessionTokens } from '@caixalertas/types'
import { createHttpClient } from './client'

type Reply = { status: number; data: unknown }

const adapterFrom =
  (handler: (request: InternalAxiosRequestConfig) => Reply): AxiosAdapter =>
  (config) => {
    const response = { ...handler(config), statusText: '', headers: {}, config }
    return response.status < 400
      ? Promise.resolve(response)
      : Promise.reject(new AxiosError('fallo', undefined, config, undefined, response))
  }

const setup = (refreshReply: Reply) => {
  let accessToken = 'caducado'
  const calls: string[] = []
  const onSessionExpired = jest.fn<() => void>()
  const { http } = createHttpClient({
    baseURL: 'https://api.test',
    platform: 'native',
    getAccessToken: () => accessToken,
    getRefreshToken: () => 'refresh-1',
    onTokensRefreshed: (tokens: SessionTokens) => {
      accessToken = tokens.accessToken
    },
    onSessionExpired,
    adapter: adapterFrom((request) => {
      calls.push(request.url ?? '')
      if (request.url === '/auth/refresh') return refreshReply
      return request.headers.get('Authorization') === 'Bearer nuevo'
        ? { status: 200, data: 'ok' }
        : { status: 401, data: {} }
    }),
  })
  return { http, calls, onSessionExpired }
}

describe('renovación de sesión', () => {
  // Formato real del backend: la respuesta va envuelta en `data`
  const success = { status: 200, data: { success: true, data: { accessToken: 'nuevo' } } }

  it('renueva y repite la petición original', async () => {
    const { http, calls } = setup(success)
    await expect(http.get('/incidents')).resolves.toMatchObject({ data: 'ok' })
    expect(calls).toEqual(['/incidents', '/auth/refresh', '/incidents'])
  })

  it('al salir con el token caducado renueva para revocar la sesión', async () => {
    const { http, calls } = setup(success)
    await http.post('/auth/logout')
    expect(calls).toEqual(['/auth/logout', '/auth/refresh', '/auth/logout'])
  })

  it('renueva una sola vez con peticiones simultáneas', async () => {
    const { http, calls } = setup(success)
    await Promise.all([http.get('/a'), http.get('/b'), http.get('/c')])
    expect(calls.filter((url) => url === '/auth/refresh')).toHaveLength(1)
  })

  it('cierra la sesión si el servidor la rechaza', async () => {
    const { http, onSessionExpired } = setup({ status: 401, data: {} })
    await expect(http.get('/incidents')).rejects.toMatchObject({ statusCode: 401 })
    expect(onSessionExpired).toHaveBeenCalledTimes(1)
  })

  it('conserva la sesión si falla el servidor', async () => {
    const { http, onSessionExpired } = setup({ status: 503, data: {} })
    await expect(http.get('/incidents')).rejects.toMatchObject({ statusCode: 503 })
    expect(onSessionExpired).not.toHaveBeenCalled()
  })
})
