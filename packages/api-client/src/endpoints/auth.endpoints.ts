import type { AxiosInstance } from 'axios'
import type { ApiResponse, LoginDto, LoginResponse, UserPublic } from '@caixalertas/types'

export const createAuthEndpoints = (client: AxiosInstance) => ({
  login: (dto: LoginDto) =>
    client.post<ApiResponse<LoginResponse>>('/auth/login', dto).then((r) => r.data),

  logout: () => client.post<undefined>('/auth/logout').then(() => undefined),

  me: () => client.get<ApiResponse<UserPublic>>('/auth/me').then((r) => r.data),
})
