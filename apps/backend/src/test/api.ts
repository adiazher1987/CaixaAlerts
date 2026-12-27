import { expect } from '@jest/globals'
import request from 'supertest'
import type { UserRole } from '@caixalertas/types'
import app from '../app'
import { createUser, PASSWORD } from './database'

export const API = '/api/v1'

export interface TokensBody {
  data: { accessToken: string; refreshToken?: string }
}

const login = async (email: string) => {
  const res = await request(app).post(`${API}/auth/login`).send({ email, password: PASSWORD })
  expect(res.status).toBe(200)
  const { accessToken, refreshToken = '' } = (res.body as TokensBody).data
  return { bearer: `Bearer ${accessToken}`, refreshToken }
}

export const loginAs = async (role: UserRole, name?: string) => {
  const user = await createUser(role, name)
  return { ...user, ...(await login(user.email)) }
}
