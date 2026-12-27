import { Platform } from 'react-native'
import { create } from 'zustand'
import { getApiClient, initApiClient } from '@caixalertas/api-client'
import type { SessionTokens, UserPublic } from '@caixalertas/types'
import type { AppEnvironment } from '../../config/environments'
import { queryClient } from '../core/queryClient'
import { secureStorage } from '../core/secureStorage'

interface AuthState {
  environment: AppEnvironment | null
  user: UserPublic | null
  /** Solo en memoria: dura minutos y se renueva. */
  accessToken: string | null
  refreshToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  /** Conecta con un entorno y recupera su sesión, si existe. */
  startSession: (environment: AppEnvironment) => Promise<void>
  /** Vuelve al selector de entorno. */
  leaveEnvironment: () => void
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
}

const signedOut = { user: null, accessToken: null, refreshToken: null, isAuthenticated: false }

// Las claves llevan el entorno: una sesión de TST nunca se envía a PRO
const storageKeys = (environment: AppEnvironment) => ({
  refreshToken: `ca_${environment.id}_refresh_token`,
  user: `ca_${environment.id}_user`,
})

export const useAuthStore = create<AuthState>((set, get) => {
  const saveTokens = async ({ accessToken, refreshToken }: SessionTokens): Promise<void> => {
    set({ accessToken, ...(refreshToken ? { refreshToken } : {}) })
    const { environment } = get()
    if (refreshToken && environment) {
      await secureStorage.set(storageKeys(environment).refreshToken, refreshToken)
    }
  }

  const clearSession = async (): Promise<void> => {
    const { environment } = get()
    set(signedOut)
    // Sin esto, el siguiente usuario vería datos en caché del anterior
    queryClient.clear()
    if (!environment) return
    const keys = storageKeys(environment)
    await Promise.all([secureStorage.remove(keys.refreshToken), secureStorage.remove(keys.user)])
  }

  /** En web no hay nada guardado: la cookie decide si la sesión continúa. */
  const restoreWeb = async (): Promise<void> => {
    await getApiClient().refreshSession()
    const { data: user } = await getApiClient().auth.me()
    if (user) set({ user, isAuthenticated: true })
  }

  /** En el móvil se entra con lo guardado, aunque no haya cobertura, y se renueva al usarlo. */
  const restoreNative = async (environment: AppEnvironment): Promise<void> => {
    const keys = storageKeys(environment)
    const [refreshToken, user] = await Promise.all([
      secureStorage.get(keys.refreshToken),
      secureStorage.get(keys.user),
    ])
    if (refreshToken && user) {
      set({ refreshToken, user: JSON.parse(user) as UserPublic, isAuthenticated: true })
    }
  }

  return {
    ...signedOut,
    environment: null,
    isLoading: true,

    startSession: async (environment) => {
      queryClient.clear()
      set({ ...signedOut, environment, isLoading: true })
      initApiClient({
        baseURL: environment.apiUrl,
        platform: Platform.OS === 'web' ? 'web' : 'native',
        getAccessToken: () => get().accessToken,
        getRefreshToken: () => get().refreshToken,
        onTokensRefreshed: saveTokens,
        onSessionExpired: clearSession,
      })
      try {
        await (Platform.OS === 'web' ? restoreWeb() : restoreNative(environment))
      } catch {
        set(signedOut)
      } finally {
        set({ isLoading: false })
      }
    },

    leaveEnvironment: () => set({ ...signedOut, environment: null }),

    login: async (email, password) => {
      const { data } = await getApiClient().auth.login({ email, password })
      if (!data) throw new Error('Respuesta de acceso sin datos')
      await saveTokens(data)
      const { environment } = get()
      if (environment) {
        await secureStorage.set(storageKeys(environment).user, JSON.stringify(data.user))
      }
      set({ user: data.user, isAuthenticated: true })
    },

    logout: async () => {
      try {
        // El servidor revoca la sesión y deja de enviar avisos a este dispositivo
        await getApiClient().auth.logout()
      } catch {
        // Sin conexión se cierra igualmente en el dispositivo
      } finally {
        await clearSession()
      }
    },
  }
})
