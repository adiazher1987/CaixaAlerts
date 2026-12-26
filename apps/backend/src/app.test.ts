import { describe, expect, it } from '@jest/globals'
import type { UserRole } from '@caixalertas/types'
import request from 'supertest'
import app from './app'
import { signAccessToken, signRefreshToken } from './utils/jwt'

const USER_ID = '507f1f77bcf86cd799439011'
const bearer = (role: UserRole) =>
  `Bearer ${signAccessToken({ id: USER_ID, email: 'test@example.com', role })}`

describe('protección de rutas', () => {
  it.each(['/incidents', '/users', '/estructura', '/auth/me'])('%s exige token', async (path) => {
    const res = await request(app).get(`/api/v1${path}`)
    expect(res.status).toBe(401)
  })

  it('rechaza un refresh token usado como access token', async () => {
    const res = await request(app)
      .get('/api/v1/incidents')
      .set('Authorization', `Bearer ${signRefreshToken(USER_ID)}`)
    expect(res.status).toBe(401)
  })

  it('readonly no puede crear incidencias', async () => {
    const res = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', bearer('readonly'))
      .send({})
    expect(res.status).toBe(403)
  })

  it('miembro_guardia no puede administrar usuarios', async () => {
    const res = await request(app)
      .get('/api/v1/users')
      .set('Authorization', bearer('miembro_guardia'))
    expect(res.status).toBe(403)
  })

  it('valida el cuerpo al crear una incidencia', async () => {
    const res = await request(app)
      .post('/api/v1/incidents')
      .set('Authorization', bearer('miembro_guardia'))
      .send({ title: 'x' })
    expect(res.status).toBe(400)
  })
})
