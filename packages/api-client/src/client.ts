import axios, {
  type AxiosAdapter,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from 'axios'
import {
  CLIENT_PLATFORM_HEADER,
  type ApiError,
  type ApiResponse,
  type ClientPlatform,
  type SessionTokens,
} from '@caixalertas/types'

export interface ApiClientConfig {
  baseURL: string
  /** En web el refresh token va en una cookie HttpOnly que este código no puede leer. */
  platform: ClientPlatform
  getAccessToken: () => string | null
  getRefreshToken: () => string | null
  onTokensRefreshed: (tokens: SessionTokens) => void | Promise<void>
  /** El servidor ha rechazado la sesión. No se llama por fallos de red. */
  onSessionExpired: () => void | Promise<void>
  timeout?: number
  /** Solo para tests. */
  adapter?: AxiosAdapter
}

export interface HttpClient {
  http: AxiosInstance
  refreshSession: () => Promise<string>
}

type RetriableRequest = InternalAxiosRequestConfig & { isRetry?: boolean }

// `/auth/logout` no está: con el token caducado hay que renovar para poder revocar la sesión
const AUTH_PATHS = ['/auth/login', '/auth/refresh']

const toApiError = (error: unknown): ApiError => {
  const response = axios.isAxiosError<Partial<ApiError>>(error) ? error.response : undefined
  return {
    success: false,
    error: response?.data.error ?? 'UNKNOWN_ERROR',
    message: response?.data.message ?? 'No se ha podido conectar con el servidor',
    statusCode: response?.status ?? 0,
    ...(response?.data.details ? { details: response.data.details } : {}),
  }
}

export const createHttpClient = (config: ApiClientConfig): HttpClient => {
  const http = axios.create({
    baseURL: config.baseURL,
    timeout: config.timeout ?? 15_000,
    withCredentials: config.platform === 'web',
    headers: { Accept: 'application/json', [CLIENT_PLATFORM_HEADER]: config.platform },
    paramsSerializer: { indexes: null }, // status=open&status=escalated
    ...(config.adapter ? { adapter: config.adapter } : {}),
  })

  let refreshing: Promise<string> | null = null

  const requestNewTokens = async (): Promise<string> => {
    const refreshToken = config.getRefreshToken()
    const body = config.platform === 'native' ? { refreshToken } : {}
    const { data } = await http.post<ApiResponse<SessionTokens>>('/auth/refresh', body)
    if (!data.data) throw new Error('Respuesta de renovación sin datos')
    await config.onTokensRefreshed(data.data)
    return data.data.accessToken
  }

  /** Las peticiones simultáneas comparten una única renovación. */
  const refreshSession = (): Promise<string> => {
    refreshing ??= requestNewTokens().finally(() => {
      refreshing = null
    })
    return refreshing
  }

  http.interceptors.request.use((request) => {
    const token = config.getAccessToken()
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
    return request
  })

  http.interceptors.response.use(undefined, async (error: unknown) => {
    const request = axios.isAxiosError(error) ? (error.config as RetriableRequest) : undefined
    const status = axios.isAxiosError(error) ? error.response?.status : undefined
    const canRefresh =
      request && status === 401 && !request.isRetry && !AUTH_PATHS.includes(request.url ?? '')

    // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- ApiError es el contrato
    if (!canRefresh) return Promise.reject(toApiError(error))

    try {
      await refreshSession()
    } catch (refreshError) {
      const { statusCode } = refreshError as ApiError
      if (statusCode === 401 || statusCode === 403) await config.onSessionExpired()
      throw refreshError
    }
    request.isRetry = true
    return http(request)
  })

  return { http, refreshSession }
}
