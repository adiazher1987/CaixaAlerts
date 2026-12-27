import type { AxiosInstance } from 'axios'
import { createHttpClient, type ApiClientConfig } from './client'
import { createAuthEndpoints } from './endpoints/auth.endpoints'
import { createIncidentEndpoints } from './endpoints/incidents.endpoints'
import { createNotificationEndpoints } from './endpoints/notifications.endpoints'
import { createReportEndpoints } from './endpoints/reports.endpoints'
import { createUserEndpoints } from './endpoints/users.endpoints'
import { createEstructuraEndpoints } from './endpoints/estructura.endpoints'

export type { ApiClientConfig }

// ─── SDK principal ────────────────────────────────────────────────────────────
export class CaixAlertasApiClient {
  private readonly http: AxiosInstance

  /** Renueva la sesión con el refresh token. En web, a partir de la cookie. */
  readonly refreshSession: () => Promise<string>

  readonly auth: ReturnType<typeof createAuthEndpoints>
  readonly incidents: ReturnType<typeof createIncidentEndpoints>
  readonly notifications: ReturnType<typeof createNotificationEndpoints>
  readonly reports: ReturnType<typeof createReportEndpoints>
  readonly users: ReturnType<typeof createUserEndpoints>
  readonly estructura: ReturnType<typeof createEstructuraEndpoints>

  constructor(config: ApiClientConfig) {
    const { http, refreshSession } = createHttpClient(config)
    this.http = http
    this.refreshSession = refreshSession
    this.auth = createAuthEndpoints(this.http)
    this.incidents = createIncidentEndpoints(this.http)
    this.notifications = createNotificationEndpoints(this.http)
    this.reports = createReportEndpoints(this.http)
    this.users = createUserEndpoints(this.http)
    this.estructura = createEstructuraEndpoints(this.http)
  }
}

// Singleton lazy — se inicializa desde la app con la config del entorno
let _instance: CaixAlertasApiClient | null = null

export const initApiClient = (config: ApiClientConfig): CaixAlertasApiClient => {
  _instance = new CaixAlertasApiClient(config)
  return _instance
}

export const getApiClient = (): CaixAlertasApiClient => {
  if (!_instance) throw new Error('API client not initialized. Call initApiClient() first.')
  return _instance
}
