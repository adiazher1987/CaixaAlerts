import { beforeEach, describe, expect, it, jest } from '@jest/globals'
import { Types } from 'mongoose'
import request from 'supertest'
import type {
  IncidentDetail,
  NotificationType,
  PaginatedResult,
  UserRole,
} from '@caixalertas/types'
import app from '../../app'
import { API, loginAs } from '../../test/api'
import { useTestDatabase } from '../../test/database'
import { NodoModel } from '../estructura/estructura.model'
import type { sendPush } from '../notifications/firebase.service'
import { NotificationModel } from '../notifications/notification.model'
import { NotificationService } from '../notifications/notification.service'
import type { SessionService } from '../sessions/session.service'
import { UserModel } from '../users/user.model'
import { IncidentModel } from './incident.model'
import { IncidentService } from './incident.service'

type Actor = Awaited<ReturnType<typeof loginAs>>

useTestDatabase()

/** Dos torres con guardias en árboles distintos, bajo el mismo cliente. */
let ana: Actor, luis: Actor, eva: Actor, cesar: Actor, bea: Actor, root: Actor, lector: Actor
let guardia1: string, guardia2: string, vacia: string

const node = async (data: object): Promise<string> => (await NodoModel.create(data)).id

beforeEach(async () => {
  const user = (role: UserRole, name: string) => loginAs(role, name)
  ana = await user('miembro_guardia', 'ana')
  luis = await user('responsable_guardia', 'luis')
  eva = await user('responsable_grupo', 'eva')
  cesar = await user('responsable_cliente', 'cesar')
  bea = await user('miembro_guardia', 'bea')
  root = await user('superadmin', 'root')
  lector = await user('readonly', 'lector')

  const cliente = await node({ nombre: 'Cliente', tipo: 'cliente', contactosAlerta: [cesar.id] })
  const torre1 = await node({
    nombre: 'Torre 1',
    tipo: 'agrupacion',
    parentId: cliente,
    contactosAlerta: [eva.id],
  })
  const torre2 = await node({ nombre: 'Torre 2', tipo: 'agrupacion', parentId: cliente })
  guardia1 = await node({
    nombre: 'Guardia 1',
    tipo: 'guardia',
    parentId: torre1,
    miembros: [ana.id],
    responsables: [luis.id],
  })
  // Sin responsables y con una torre sin contactos: el siguiente nivel con gente es el cliente
  guardia2 = await node({
    nombre: 'Guardia 2',
    tipo: 'guardia',
    parentId: torre2,
    miembros: [bea.id],
  })
  vacia = await node({ nombre: 'Vacía', tipo: 'guardia', parentId: torre2 })
})

const post = (actor: Actor, path: string, body: object) =>
  request(app).post(`${API}/incidents${path}`).set('Authorization', actor.bearer).send(body)
const get = async (actor: Actor, id: string): Promise<IncidentDetail> => {
  const res = await request(app).get(`${API}/incidents/${id}`).set('Authorization', actor.bearer)
  return (res.body as { data: IncidentDetail }).data
}
const detail = (res: { status: number; body: unknown }): IncidentDetail => {
  expect({ status: res.status, body: res.body }).toMatchObject({ body: { success: true } })
  return (res.body as { data: IncidentDetail }).data
}

const draft = (originGroupId = guardia1) => ({
  title: 'No responde el portal',
  description: 'Los usuarios ven un error 500',
  application: 'Portal',
  severity: 'P3',
  originGroupId,
})
const create = async (): Promise<IncidentDetail> => detail(await post(ana, '', draft()))

/** Ejecuta la acción con la versión vigente. */
const act = async (actor: Actor, id: string, action: string, body: object = {}) =>
  post(actor, `/${id}/${action}`, { version: (await get(root, id)).version, ...body })
const reason = 'Afecta a toda la oficina'

const notified = async (type: NotificationType): Promise<string[]> =>
  (await NotificationModel.find({ type })).map((item) => item.userId.toString()).sort()

describe('crear', () => {
  it('avisa a la guardia y deja constancia', async () => {
    const incident = await create()
    expect(await notified('incident_created')).toEqual([ana.id])
    expect(incident).toMatchObject({ status: 'open', currentEscalationLevel: 1, version: 0 })
    expect(incident.timeline).toMatchObject([
      { type: 'created', userName: 'ana', metadata: { notified: ['ana'] } },
    ])
    expect(incident.escalationChain.map((step) => step.people.map(({ name }) => name))).toEqual([
      ['ana'],
      ['luis'],
      ['eva'],
      ['cesar'],
    ])
  })

  it('no la acepta si no hay a quién avisar', async () => {
    await NodoModel.updateOne({ _id: vacia }, { miembros: [lector.id] })
    expect((await post(root, '', draft(vacia))).status).toBe(409)
    expect(await IncidentModel.countDocuments()).toBe(0)
  })

  it('rechaza a readonly y a quien no es de la guardia', async () => {
    expect((await post(lector, '', draft())).status).toBe(403)
    expect((await post(bea, '', draft())).status).toBe(403)
  })
})

describe('escalar', () => {
  it('sube nivel a nivel, por decisión de quien lo tiene en cada momento', async () => {
    const { id } = await create()
    let current = detail(await act(ana, id, 'escalate', { reason }))
    expect(current).toMatchObject({ status: 'escalated', currentEscalationLevel: 2 })
    expect(current.timeline.at(-1)).toMatchObject({
      type: 'escalated',
      message: reason,
      metadata: { fromLevel: 1, toLevel: 2, notified: ['luis'] },
    })
    expect(await notified('incident_escalated')).toEqual([luis.id])

    // El nivel 1 ya no decide, y los superiores todavía tampoco
    expect((await act(ana, id, 'escalate', { reason })).status).toBe(403)
    expect((await act(eva, id, 'escalate', { reason })).status).toBe(403)

    current = detail(await act(luis, id, 'escalate', { reason }))
    expect(current.currentEscalationLevel).toBe(3)
    current = detail(await act(eva, id, 'escalate', { reason }))
    expect(current.currentEscalationLevel).toBe(4)
    // Último nivel: ni siquiera superadmin puede subir más
    expect((await get(root, id)).actions).not.toContain('escalate')
    expect((await act(cesar, id, 'escalate', { reason })).status).toBe(403)
  })

  it('exige motivo', async () => {
    const { id } = await create()
    expect((await act(ana, id, 'escalate')).status).toBe(400)
  })

  it('pasa de largo por niveles sin personas y lo registra', async () => {
    const { id } = detail(await post(bea, '', draft(guardia2)))
    const current = detail(await act(bea, id, 'escalate', { reason }))
    expect(current.currentEscalationLevel).toBe(4)
    expect(current.timeline.at(-1)?.metadata?.skippedLevels).toEqual([2, 3])
  })

  it('dos personas a la vez producen un solo cambio', async () => {
    const { id, version } = await create()
    const results = await Promise.all(
      [ana, root].map((actor) => post(actor, `/${id}/escalate`, { version, reason })),
    )
    expect(results.map((res) => res.status).sort()).toEqual([200, 409])
    expect((await get(ana, id)).currentEscalationLevel).toBe(2)
    expect(await notified('incident_escalated')).toHaveLength(1)
  })
})

describe('traspasar', () => {
  it('pasa a una guardia de otra torre y empieza en su nivel 1', async () => {
    const { id } = await create()
    await act(ana, id, 'escalate', { reason })
    const moved = detail(await act(luis, id, 'transfer', { reason, guardiaId: guardia2 }))
    expect(moved).toMatchObject({
      status: 'open',
      originGroupId: guardia1,
      guardiaId: guardia2,
      involvedGroupIds: [guardia1, guardia2],
      currentEscalationLevel: 1,
    })
    expect(moved.timeline.at(-1)).toMatchObject({
      type: 'transferred',
      metadata: { fromGuardia: 'Guardia 1', toGuardia: 'Guardia 2', notified: ['bea'] },
    })
    expect(await notified('incident_transferred')).toEqual([bea.id])

    // La anterior conserva la vista y puede aportar información, pero ya no la gestiona
    expect((await get(ana, id)).actions).toEqual(['comment'])
    expect((await get(bea, id)).actions).toContain('escalate')
  })

  it('no permite a una guardia ajena llevársela, ni enviarla a una sin personas', async () => {
    const { id } = await create()
    expect((await act(bea, id, 'transfer', { reason, guardiaId: guardia2 })).status).toBe(403)
    expect((await act(ana, id, 'transfer', { reason, guardiaId: vacia })).status).toBe(409)
    expect((await act(ana, id, 'transfer', { reason, guardiaId: guardia1 })).status).toBe(400)
    expect((await get(ana, id)).guardiaId).toBe(guardia1)
  })
})

describe('gestionar', () => {
  it('registra quién la atiende, las notas y la prioridad', async () => {
    const { id } = await create()
    detail(await act(ana, id, 'take'))
    detail(
      await post(ana, `/${id}/comments`, { message: 'Puede ser la BD', category: 'hypothesis' }),
    )
    const current = detail(await act(ana, id, 'severity', { reason, severity: 'P1' }))
    expect(current).toMatchObject({ status: 'in_progress', assignedToName: 'ana', severity: 'P1' })
    const hours = (Date.parse(current.slaDeadline) - Date.parse(current.createdAt)) / 3_600_000
    expect(hours).toBeCloseTo(4, 1)
    expect(current.timeline.map(({ type }) => type)).toEqual([
      'created',
      'taken',
      'comment',
      'severity_changed',
    ])
    expect(current.timeline[2]).toMatchObject({
      message: 'Puede ser la BD',
      metadata: { category: 'hypothesis' },
    })
  })

  it('una nota no invalida la acción que otro está preparando', async () => {
    const { id, version } = await create()
    detail(await post(ana, `/${id}/comments`, { message: 'Lo miro' }))
    expect((await post(ana, `/${id}/take`, { version })).status).toBe(200)
  })

  it('todos la ven, pero solo quien participa puede anotar', async () => {
    const { id } = await create()
    for (const actor of [bea, lector]) {
      expect(await get(actor, id)).toMatchObject({ id, actions: [] })
      expect((await post(actor, `/${id}/comments`, { message: 'Hola' })).status).toBe(403)
    }
  })

  it('se resuelve, se reabre y se cierra; cerrada no admite cambios', async () => {
    const { id } = await create()
    await act(ana, id, 'escalate', { reason })
    const summary = { resolutionSummary: 'Reiniciado el servicio', rootCause: 'Memoria agotada' }
    expect(detail(await act(luis, id, 'resolve', summary)).status).toBe('resolved')
    expect(await notified('incident_resolved')).toEqual([ana.id])
    const reopened = detail(await act(ana, id, 'reopen', { reason: 'Vuelve a fallar' }))
    expect(reopened.status).toBe('open')
    expect(reopened.resolutionSummary).toBeUndefined()

    await act(luis, id, 'resolve', summary)
    expect(detail(await act(luis, id, 'close')).actions).toEqual([])
    expect((await post(luis, `/${id}/comments`, { message: 'Tarde' })).status).toBe(403)
    expect((await act(root, id, 'reopen', { reason })).status).toBe(403)
  })

  it('completa las incidencias creadas antes de este cambio', async () => {
    const { insertedId } = await IncidentModel.collection.insertOne({
      title: 'Antigua',
      description: 'Sin cadena guardada',
      severity: 'P2',
      status: 'acknowledged',
      originGroupId: new Types.ObjectId(guardia1),
      currentEscalationLevel: 1,
      timeline: [],
      isActive: true,
      createdAt: new Date(),
    })
    const id = insertedId.toString()
    expect((await get(ana, id)).actions).toContain('escalate')
    expect(detail(await act(ana, id, 'escalate', { reason }))).toMatchObject({
      currentEscalationLevel: 2,
      guardiaId: guardia1,
    })
  })
})

describe('listado', () => {
  const list = async (actor: Actor, query: string) => {
    const url = `${API}/incidents?${query}`
    const res = await request(app).get(url).set('Authorization', actor.bearer)
    return res.status === 200
      ? (res.body as { data: PaginatedResult<object> }).data.total
      : res.status
  }

  it('filtra por estado, texto literal y participación', async () => {
    await create()
    detail(await post(ana, '', { ...draft(), title: 'Error (a+)+$' }))
    expect(await list(lector, 'status=open&status=escalated')).toBe(2)
    expect(await list(lector, `search=${encodeURIComponent('(a+)+$')}`)).toBe(1)
    expect(await list(lector, 'search=.*')).toBe(0)
    expect(await list(ana, 'mine=true')).toBe(2)
    expect(await list(bea, 'mine=true')).toBe(0)
    expect(await list(lector, 'limit=100000')).toBe(400)
    expect(await list(lector, 'status[$ne]=open')).toBe(400)
  })
})

describe('estructura y SLA', () => {
  it('no borra un nodo del que depende una incidencia activa', async () => {
    await create()
    const res = await request(app)
      .delete(`${API}/estructura/${guardia1}`)
      .set('Authorization', root.bearer)
    expect(res.status).toBe(409)
  })

  it('marca el SLA vencido sin escalar', async () => {
    const { id } = await create()
    await IncidentModel.updateOne({ _id: id }, { slaDeadline: new Date(0) })
    await new IncidentService({} as NotificationService).markSlaBreaches()
    expect(await get(ana, id)).toMatchObject({ slaBreached: true, currentEscalationLevel: 1 })
  })
})

describe('avisos pendientes', () => {
  it('recupera el aviso si falla al repartirlo, sin duplicarlo', async () => {
    const { id } = await create()
    const spy = jest
      .spyOn(NotificationModel, 'bulkWrite')
      .mockRejectedValueOnce(new Error('caída'))
    const current = detail(await act(ana, id, 'escalate', { reason }))
    spy.mockRestore()
    expect(current).not.toHaveProperty('pendingNotices')
    expect(await notified('incident_escalated')).toEqual([])

    const service = new IncidentService(new NotificationService({} as SessionService))
    const [pending] = (await IncidentModel.findById(id))?.pendingNotices ?? []
    await service.dispatchPendingNotices()
    expect(await notified('incident_escalated')).toEqual([luis.id])
    expect((await IncidentModel.findById(id))?.pendingNotices).toHaveLength(0)

    // Se repartió, pero el proceso murió antes de anotarlo
    await IncidentModel.updateOne({ _id: id }, { $push: { pendingNotices: pending } })
    await service.dispatchPendingNotices()
    expect(await notified('incident_escalated')).toEqual([luis.id])
  })
})

describe('envío al móvil', () => {
  const removePushTokens = jest.fn<(tokens: string[]) => Promise<void>>(() => Promise.resolve())
  const setup = (send: typeof sendPush) => {
    const sessions = { getPushTokens: () => Promise.resolve(['movil']), removePushTokens }
    const mock = jest.fn(send)
    const service = new NotificationService(sessions as unknown as SessionService, {
      isEnabled: () => true,
      send: mock,
    })
    return { service, mock }
  }
  const insert = () =>
    NotificationModel.create({
      userId: ana.id,
      type: 'incident_escalated',
      title: 'P1 · Escalada a nivel 2',
      body: 'Portal\nMotivo',
      data: { incidentId: guardia1, escalationLevel: 2 },
      push: { status: 'pending' },
    })
  const statusOf = async () => (await NotificationModel.findOne())?.push

  it('lleva el enlace a la incidencia y se envía una sola vez', async () => {
    const { service, mock } = setup(() => Promise.resolve({ delivered: 1, failed: 0, invalid: [] }))
    await insert()
    await Promise.all([service.deliverPending(), service.deliverPending()])
    expect(mock).toHaveBeenCalledTimes(1)
    expect(mock).toHaveBeenCalledWith(
      ['movil'],
      expect.objectContaining({ data: { incidentId: guardia1, escalationLevel: '2' } }),
    )
    expect((await statusOf())?.status).toBe('sent')
  })

  it('reintenta si Firebase falla y se rinde al quinto intento', async () => {
    const { service, mock } = setup(() => Promise.reject(new Error('sin red')))
    await insert()
    for (let i = 0; i < 6; i++) {
      await service.deliverPending()
      await NotificationModel.updateMany({}, { 'push.nextAttemptAt': new Date(0) })
    }
    expect(mock).toHaveBeenCalledTimes(5)
    expect((await statusOf())?.status).toBe('failed')
  })

  it('da de baja los dispositivos que ya no existen', async () => {
    const { service } = setup(() =>
      Promise.resolve({ delivered: 0, failed: 0, invalid: ['movil'] }),
    )
    await insert()
    await service.deliverPending()
    expect(removePushTokens).toHaveBeenCalledWith(['movil'])
    expect((await statusOf())?.status).toBe('no_device')
  })

  it('no guarda avisos de personas dadas de baja', async () => {
    await UserModel.updateOne({ _id: luis.id }, { isActive: false })
    const { id } = await create()
    const current = detail(await act(ana, id, 'escalate', { reason }))
    expect(current.currentEscalationLevel).toBe(3)
    expect(await notified('incident_escalated')).toEqual([eva.id])
  })
})
