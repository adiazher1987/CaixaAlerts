import { describe, expect, it } from '@jest/globals'
import request from 'supertest'
import type { UserRole } from '@caixalertas/types'
import app from './app'
import { SessionModel } from './modules/sessions/session.model'
import { sessionService } from './modules/sessions/session.service'
import { UserModel } from './modules/users/user.model'
import { API, loginAs, type TokensBody } from './test/api'
import { createUser, PASSWORD, useTestDatabase } from './test/database'

const refresh = (refreshToken: string) =>
  request(app).post(`${API}/auth/refresh`).send({ refreshToken })

useTestDatabase()

describe('sesión', () => {
  it.each(['/incidents', '/users', '/estructura', '/notifications', '/auth/me'])(
    '%s exige sesión',
    async (path) => {
      expect((await request(app).get(API + path)).status).toBe(401)
    },
  )

  it('no devuelve datos internos al entrar', async () => {
    const { email } = await createUser('readonly')
    const res = await request(app).post(`${API}/auth/login`).send({ email, password: PASSWORD })
    expect(res.text).not.toMatch(/passwordHash|loginAttempts/)
  })

  it('responde igual con usuario inexistente y con contraseña errónea', async () => {
    const { email } = await createUser('readonly')
    const attempt = (address: string) =>
      request(app).post(`${API}/auth/login`).send({ email: address, password: 'incorrecta' })
    const [wrong, unknown] = [await attempt(email), await attempt('nadie@example.com')]
    expect(wrong.status).toBe(401)
    expect(unknown.body).toEqual(wrong.body)
  })

  it('bloquea la cuenta tras cinco fallos', async () => {
    const { email } = await createUser('readonly')
    for (let i = 0; i < 5; i++) {
      await request(app).post(`${API}/auth/login`).send({ email, password: 'incorrecta' })
    }
    const res = await request(app).post(`${API}/auth/login`).send({ email, password: PASSWORD })
    expect(res.status).toBe(401)
  })

  it('rota el refresh token', async () => {
    const { refreshToken } = await loginAs('readonly')
    const res = await refresh(refreshToken)
    expect(res.status).toBe(200)
    expect((res.body as TokensBody).data.refreshToken).not.toBe(refreshToken)
  })

  it('cierra la sesión si se reutiliza un refresh token antiguo', async () => {
    const { refreshToken, bearer } = await loginAs('readonly')
    await refresh(refreshToken)
    await SessionModel.updateMany({}, { rotatedAt: new Date(Date.now() - 60_000) })
    expect((await refresh(refreshToken)).status).toBe(401)
    const me = await request(app).get(`${API}/auth/me`).set('Authorization', bearer)
    expect(me.status).toBe(401)
  })

  it('tolera dos renovaciones simultáneas', async () => {
    const { refreshToken } = await loginAs('readonly')
    const results = await Promise.all([refresh(refreshToken), refresh(refreshToken)])
    expect(results.map((res) => res.status)).toEqual([200, 200])
  })

  it('al salir invalida el acceso y desvincula el dispositivo', async () => {
    const { id, bearer, refreshToken } = await loginAs('readonly')
    await request(app)
      .put(`${API}/notifications/push-token`)
      .set('Authorization', bearer)
      .send({ token: 'dispositivo' })
    expect(await sessionService.getPushTokens(id)).toEqual(['dispositivo'])

    await request(app).post(`${API}/auth/logout`).set('Authorization', bearer)
    expect(await sessionService.getPushTokens(id)).toEqual([])
    expect((await refresh(refreshToken)).status).toBe(401)
    const me = await request(app).get(`${API}/auth/me`).set('Authorization', bearer)
    expect(me.status).toBe(401)
  })

  it('en web entrega el refresh token solo en una cookie HttpOnly', async () => {
    const { email } = await createUser('readonly')
    const agent = request.agent(app)
    const res = await agent
      .post(`${API}/auth/login`)
      .set('X-Client-Platform', 'web')
      .send({ email, password: PASSWORD })
    expect((res.body as TokensBody).data.refreshToken).toBeUndefined()
    expect(String(res.headers['set-cookie'])).toMatch(/HttpOnly.*SameSite=Strict/)

    const renewed = await agent.post(`${API}/auth/refresh`).set('X-Client-Platform', 'web')
    expect(renewed.status).toBe(200)
    // Sin la cabecera propia, la cookie no sirve: protección CSRF
    expect((await agent.post(`${API}/auth/refresh`)).status).toBe(400)
  })
})

describe('administración de usuarios', () => {
  const newUser = (role: UserRole) => ({
    email: 'nuevo@example.com',
    name: 'Nuevo',
    password: 'contraseña-larga',
    role,
  })

  it.each<UserRole>(['superadmin', 'responsable_cliente', 'responsable_grupo'])(
    'responsable_grupo no puede crear un %s',
    async (role) => {
      const { bearer } = await loginAs('responsable_grupo')
      const res = await request(app)
        .post(`${API}/users`)
        .set('Authorization', bearer)
        .send(newUser(role))
      expect(res.status).toBe(403)
    },
  )

  it('responsable_grupo sí puede crear un miembro', async () => {
    const { bearer } = await loginAs('responsable_grupo')
    const res = await request(app)
      .post(`${API}/users`)
      .set('Authorization', bearer)
      .send(newUser('miembro_guardia'))
    expect(res.status).toBe(201)
  })

  it('no permite ascender a nadie ni cambiar la contraseña de un superior', async () => {
    const admin = await createUser('superadmin')
    const member = await createUser('miembro_guardia')
    const { bearer } = await loginAs('responsable_grupo')
    const patch = (id: string, body: object) =>
      request(app).patch(`${API}/users/${id}`).set('Authorization', bearer).send(body)
    expect((await patch(member.id, { role: 'superadmin' })).status).toBe(403)
    expect((await patch(admin.id, { password: 'contraseña-robada' })).status).toBe(403)
  })

  it('rechaza campos no previstos', async () => {
    const { bearer } = await loginAs('superadmin')
    const res = await request(app)
      .post(`${API}/users`)
      .set('Authorization', bearer)
      .send({ ...newUser('readonly'), passwordHash: 'x' })
    expect(res.status).toBe(400)
  })

  it('desactivar a un usuario corta su sesión al momento', async () => {
    const victim = await loginAs('miembro_guardia')
    const { bearer } = await loginAs('superadmin')
    await request(app).delete(`${API}/users/${victim.id}`).set('Authorization', bearer)
    const me = await request(app).get(`${API}/auth/me`).set('Authorization', victim.bearer)
    expect(me.status).toBe(401)
  })

  it('un cambio de rol se aplica sin volver a entrar', async () => {
    const { id, bearer } = await loginAs('superadmin')
    await UserModel.updateOne({ _id: id }, { role: 'readonly' })
    const res = await request(app).get(`${API}/users`).set('Authorization', bearer)
    expect(res.status).toBe(403)
  })
})
