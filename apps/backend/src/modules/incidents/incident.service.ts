import { Types, type UpdateQuery } from 'mongoose'
import {
  ACTIVE_STATUSES,
  type AddCommentDto,
  type ChangeSeverityDto,
  type CreateIncidentDto,
  type EscalationStepWithPeople,
  type IncidentAction,
  type IncidentDetail,
  type IncidentFilters,
  type NotificationType,
  type PaginatedResult,
  type ReasonDto,
  type ResolveIncidentDto,
  type TimelineEventType,
  type TimelineMetadata,
  type TransferIncidentDto,
  type VersionedDto,
} from '@caixalertas/types'
import type { AuthUser } from '../../middleware/auth.middleware'
import { AppError } from '../../middleware/errorHandler.middleware'
import { logger } from '../../utils/logger'
import { NodoModel } from '../estructura/estructura.model'
import type { NotificationService } from '../notifications/notification.service'
import { buildChain, entryStep, nextStep, withPeople } from './incident.escalation'
import {
  IncidentModel,
  slaDeadlineFor,
  type IIncident,
  type IPendingNotice,
  type IncidentDocument,
  type ITimelineEvent,
} from './incident.model'
import { allowedActions } from './incident.policy'

type People = { id: string; name: string }[]

interface Change {
  event: TimelineEventType
  message?: string
  metadata?: TimelineMetadata
  set: UpdateQuery<IIncident>['$set']
  unset?: ('assignedToId' | 'assignedToName' | 'resolvedAt' | 'resolutionSummary')[]
  /** Guardia que se suma al recorrido. */
  guardiaId?: Types.ObjectId
  notice?: NoticeDraft
}

interface NoticeDraft {
  type: NotificationType
  title: string
  people: People
}

const conflict = () =>
  new AppError(409, 'CONFLICT', 'La incidencia ha cambiado. Revisa su estado y vuelve a intentarlo')
const noPeople = () =>
  new AppError(409, 'CONFLICT', 'La guardia no tiene ninguna persona activa a la que avisar')

const RELEASED: Change['unset'] = ['assignedToId', 'assignedToName']

const eventFrom = (
  actor: AuthUser,
  type: TimelineEventType,
  message = '',
  metadata?: TimelineMetadata,
): ITimelineEvent => ({
  _id: new Types.ObjectId(),
  type,
  userId: new Types.ObjectId(actor.id),
  userName: actor.name,
  message,
  ...(metadata ? { metadata } : {}),
  createdAt: new Date(),
})

const namesOf = (people: People): string[] => people.map(({ name }) => name)

const noticeFrom = (
  incident: Pick<IIncident, 'title' | 'severity' | 'currentEscalationLevel'> & {
    _id: Types.ObjectId
  },
  detail: string,
  { type, title, people }: NoticeDraft,
): IPendingNotice => ({
  _id: new Types.ObjectId(),
  userIds: [...new Set(people.map(({ id }) => id))].map((id) => new Types.ObjectId(id)),
  type,
  title,
  body: detail ? `${incident.title}\n${detail}` : incident.title,
  data: {
    incidentId: incident._id.toString(),
    severity: incident.severity,
    escalationLevel: incident.currentEscalationLevel,
  },
})

export class IncidentService {
  constructor(private readonly notifications: NotificationService) {}

  async list(actor: AuthUser, filters: IncidentFilters): Promise<PaginatedResult<object>> {
    const { page = 1, limit = 20, status, severity, groupId, slaBreached, search } = filters
    const conditions: Record<string, unknown>[] = [{ isActive: true }]

    if (status) conditions.push({ status: { $in: [status].flat() } })
    if (severity) conditions.push({ severity: { $in: [severity].flat() } })
    if (groupId) conditions.push({ involvedGroupIds: groupId })
    if (filters.mine) conditions.push({ participantIds: actor.id })
    if (slaBreached !== undefined) conditions.push({ slaBreached })
    if (filters.dateFrom) conditions.push({ createdAt: { $gte: new Date(filters.dateFrom) } })
    if (filters.dateTo) conditions.push({ createdAt: { $lte: new Date(filters.dateTo) } })
    if (search) {
      // Se escapa para buscar texto literal: el usuario no puede enviar expresiones regulares
      const text = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
      conditions.push({ $or: [{ title: text }, { description: text }, { application: text }] })
    }
    const query = { $and: conditions }

    const [incidents, total] = await Promise.all([
      IncidentModel.find(query)
        .select('-timeline -participantIds -isActive -pendingNotices')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      IncidentModel.countDocuments(query),
    ])
    const totalPages = Math.ceil(total / limit)
    return {
      data: incidents.map(({ _id, __v, ...incident }) => ({
        ...incident,
        id: _id.toString(),
        // Las incidencias antiguas no la tienen guardada
        escalationChain: incident.escalationChain ?? [],
      })),
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    }
  }

  async getById(actor: AuthUser, id: string): Promise<IncidentDetail> {
    const incident = await this.findOrThrow(id)
    return this.toDetail(actor, incident, await withPeople(incident.escalationChain))
  }

  async create(actor: AuthUser, dto: CreateIncidentDto): Promise<IncidentDetail> {
    await this.assertCanCreate(actor, dto.originGroupId)
    const chain = await buildChain(dto.originGroupId)
    const steps = await withPeople(chain)
    const first = entryStep(steps)
    if (!first) throw noPeople()

    const guardiaId = new Types.ObjectId(dto.originGroupId)
    const _id = new Types.ObjectId()
    const notice = noticeFrom(
      { ...dto, _id, currentEscalationLevel: first.level },
      dto.description,
      {
        type: 'incident_created',
        title: `${dto.severity} · Nueva incidencia`,
        people: first.people,
      },
    )
    const incident = await IncidentModel.create({
      _id,
      ...dto,
      pendingNotices: [notice],
      guardiaId,
      involvedGroupIds: [guardiaId],
      escalationChain: chain,
      currentEscalationLevel: first.level,
      participantIds: [actor.id, ...first.people.map(({ id }) => id)],
      createdById: actor.id,
      slaDeadline: slaDeadlineFor(dto.severity, new Date()),
      timeline: [
        eventFrom(actor, 'created', '', {
          toGuardia: first.name,
          toLevel: first.level,
          notified: namesOf(first.people),
        }),
      ],
    })
    await this.dispatch(incident._id, [notice])
    return this.toDetail(actor, incident, steps)
  }

  /** Quien la atiende queda como responsable visible para todos. */
  async take(actor: AuthUser, id: string, dto: VersionedDto): Promise<IncidentDetail> {
    const { incident } = await this.authorize(actor, id, 'take', dto.version)
    return this.apply(actor, incident, {
      event: 'taken',
      metadata: { toLevel: incident.currentEscalationLevel },
      set: {
        status: 'in_progress',
        assignedToId: new Types.ObjectId(actor.id),
        assignedToName: actor.name,
      },
    })
  }

  /** Sube al siguiente nivel de la guardia actual. */
  async escalate(actor: AuthUser, id: string, dto: ReasonDto): Promise<IncidentDetail> {
    const { incident, steps } = await this.authorize(actor, id, 'escalate', dto.version)
    const from = incident.currentEscalationLevel
    const target = nextStep(steps, from)
    if (!target) throw conflict()

    const skippedLevels = steps
      .filter(({ level }) => level > from && level < target.level)
      .map(({ level }) => level)
    return this.apply(actor, incident, {
      event: 'escalated',
      message: dto.reason,
      metadata: {
        fromLevel: from,
        toLevel: target.level,
        levelName: target.name,
        notified: namesOf(target.people),
        ...(skippedLevels.length > 0 ? { skippedLevels } : {}),
      },
      set: { status: 'escalated', currentEscalationLevel: target.level },
      unset: RELEASED,
      notice: {
        type: 'incident_escalated',
        title: `${incident.severity} · Escalada a nivel ${target.level}`,
        people: target.people,
      },
    })
  }

  /** Pasa a otra guardia, de cualquier árbol, y empieza allí desde su primer nivel. */
  async transfer(actor: AuthUser, id: string, dto: TransferIncidentDto): Promise<IncidentDetail> {
    const { incident } = await this.authorize(actor, id, 'transfer', dto.version)
    if (incident.guardiaId.toString() === dto.guardiaId) {
      throw new AppError(400, 'BAD_REQUEST', 'La incidencia ya está en esa guardia')
    }
    const chain = await buildChain(dto.guardiaId)
    const first = entryStep(await withPeople(chain))
    if (!first) throw noPeople()

    const guardiaId = new Types.ObjectId(dto.guardiaId)
    return this.apply(actor, incident, {
      event: 'transferred',
      message: dto.reason,
      metadata: {
        fromLevel: incident.currentEscalationLevel,
        toLevel: first.level,
        toGuardia: first.name,
        notified: namesOf(first.people),
        ...(incident.escalationChain[0] ? { fromGuardia: incident.escalationChain[0].name } : {}),
      },
      set: {
        status: 'open',
        guardiaId,
        escalationChain: chain,
        currentEscalationLevel: first.level,
      },
      unset: RELEASED,
      guardiaId,
      notice: {
        type: 'incident_transferred',
        title: `${incident.severity} · Traspasada a ${first.name}`,
        people: first.people,
      },
    })
  }

  async changeSeverity(
    actor: AuthUser,
    id: string,
    dto: ChangeSeverityDto,
  ): Promise<IncidentDetail> {
    const { incident } = await this.authorize(actor, id, 'change_severity', dto.version)
    if (incident.severity === dto.severity) {
      throw new AppError(400, 'BAD_REQUEST', 'La incidencia ya tiene esa prioridad')
    }
    const slaDeadline = slaDeadlineFor(dto.severity, incident.createdAt)
    return this.apply(actor, incident, {
      event: 'severity_changed',
      message: dto.reason,
      metadata: { fromSeverity: incident.severity, toSeverity: dto.severity },
      set: { severity: dto.severity, slaDeadline, slaBreached: slaDeadline < new Date() },
    })
  }

  async resolve(actor: AuthUser, id: string, dto: ResolveIncidentDto): Promise<IncidentDetail> {
    const { incident, steps } = await this.authorize(actor, id, 'resolve', dto.version)
    const { rootCause, preventiveActions } = dto
    return this.apply(actor, incident, {
      event: 'resolved',
      message: dto.resolutionSummary,
      metadata: {
        ...(rootCause ? { rootCause } : {}),
        ...(preventiveActions ? { preventiveActions } : {}),
      },
      set: {
        status: 'resolved',
        resolvedAt: new Date(),
        resolutionSummary: dto.resolutionSummary,
      },
      notice: {
        type: 'incident_resolved',
        title: `${incident.severity} · Resuelta`,
        people: this.reachedPeople(incident, steps).filter((person) => person.id !== actor.id),
      },
    })
  }

  async reopen(actor: AuthUser, id: string, dto: ReasonDto): Promise<IncidentDetail> {
    const { incident, steps } = await this.authorize(actor, id, 'reopen', dto.version)
    const people = steps
      .filter(({ level }) => level === incident.currentEscalationLevel)
      .flatMap((step) => step.people)
    return this.apply(actor, incident, {
      event: 'reopened',
      message: dto.reason,
      metadata: { toLevel: incident.currentEscalationLevel, notified: namesOf(people) },
      set: { status: 'open' },
      unset: ['assignedToId', 'assignedToName', 'resolvedAt', 'resolutionSummary'],
      notice: {
        type: 'incident_reopened',
        title: `${incident.severity} · Reabierta`,
        people,
      },
    })
  }

  async close(actor: AuthUser, id: string, dto: VersionedDto): Promise<IncidentDetail> {
    const { incident } = await this.authorize(actor, id, 'close', dto.version)
    return this.apply(actor, incident, {
      event: 'closed',
      set: { status: 'closed', closedAt: new Date() },
    })
  }

  /** Las notas no cambian la versión: anotar no invalida la decisión que otro está tomando. */
  async addComment(actor: AuthUser, id: string, dto: AddCommentDto): Promise<IncidentDetail> {
    await this.authorize(actor, id, 'comment')
    const event = eventFrom(actor, 'comment', dto.message, { category: dto.category })
    const updated = await IncidentModel.findOneAndUpdate(
      { _id: id, status: { $ne: 'closed' } },
      { $push: { timeline: event }, $addToSet: { participantIds: actor.id } },
      { returnDocument: 'after' },
    )
    if (!updated) throw conflict()
    return this.toDetail(actor, updated, await withPeople(updated.escalationChain))
  }

  /** Marca las que han superado su plazo. No escala: eso lo decide una persona. */
  async markSlaBreaches(): Promise<void> {
    await IncidentModel.updateMany(
      {
        slaBreached: false,
        slaDeadline: { $lt: new Date() },
        status: { $in: ACTIVE_STATUSES },
      },
      { $set: { slaBreached: true } },
    )
  }

  async dispatchPendingNotices(): Promise<void> {
    const incidents = await IncidentModel.find({ 'pendingNotices._id': { $exists: true } })
      .select('pendingNotices')
      .limit(100)
      .lean()
    for (const { _id, pendingNotices } of incidents) await this.dispatch(_id, pendingNotices)
  }

  private async authorize(
    actor: AuthUser,
    id: string,
    action: IncidentAction,
    version?: number,
  ): Promise<{ incident: IncidentDocument; steps: EscalationStepWithPeople[] }> {
    const incident = await this.findOrThrow(id)
    // Antes que el permiso: quien llega tarde debe saber que la incidencia ha cambiado
    if (version !== undefined && version !== incident.version) throw conflict()
    const steps = await withPeople(incident.escalationChain)
    if (!allowedActions(incident, steps, actor).includes(action)) {
      throw new AppError(403, 'FORBIDDEN', 'No puedes hacer esta acción en el estado actual')
    }
    return { incident, steps }
  }

  /** Guarda cambio e historial en una sola operación, solo si nadie se ha adelantado. */
  private async apply(
    actor: AuthUser,
    incident: IncidentDocument,
    change: Change,
  ): Promise<IncidentDetail> {
    const people = change.notice?.people ?? []
    const notice =
      change.notice && people.length > 0
        ? noticeFrom(
            {
              _id: incident._id,
              title: incident.title,
              severity: incident.severity,
              currentEscalationLevel: change.metadata?.toLevel ?? incident.currentEscalationLevel,
            },
            change.message ?? '',
            change.notice,
          )
        : null
    const updated = await IncidentModel.findOneAndUpdate(
      // `null` cubre las incidencias antiguas, sin versión
      { _id: incident._id, version: incident.version || { $in: [0, null] } },
      {
        $set: { ...this.legacyDefaults(incident), ...change.set, version: incident.version + 1 },
        ...(change.unset
          ? { $unset: Object.fromEntries(change.unset.map((field) => [field, 1])) }
          : {}),
        $push: {
          timeline: eventFrom(actor, change.event, change.message, change.metadata),
          ...(notice ? { pendingNotices: notice } : {}),
        },
        $addToSet: {
          participantIds: {
            $each: [actor.id, ...people.map(({ id }) => id)].map((id) => new Types.ObjectId(id)),
          },
          ...(change.guardiaId ? { involvedGroupIds: change.guardiaId } : {}),
        },
      },
      { returnDocument: 'after', runValidators: true },
    )
    if (!updated) throw conflict()
    if (notice) await this.dispatch(updated._id, [notice])
    return this.toDetail(actor, updated, await withPeople(updated.escalationChain))
  }

  /**
   * Reparte los avisos ya guardados en la incidencia. Si falla o el proceso muere,
   * siguen ahí y `dispatchPendingNotices` los retoma.
   */
  private async dispatch(incidentId: Types.ObjectId, notices: IPendingNotice[]): Promise<void> {
    try {
      for (const { _id: id, userIds, type, title, body, data } of notices) {
        await this.notifications.notify({ id, userIds, type, title, body, data })
        await IncidentModel.updateOne(
          { _id: incidentId },
          { $pull: { pendingNotices: { _id: id } } },
          { timestamps: false },
        )
      }
    } catch (error) {
      logger.error('Avisos pendientes de repartir', {
        incidentId: incidentId.toString(),
        message: error instanceof Error ? error.message : 'desconocido',
      })
    }
  }

  private reachedPeople(incident: IncidentDocument, steps: EscalationStepWithPeople[]): People {
    const people = steps
      .filter(({ level }) => level <= incident.currentEscalationLevel)
      .flatMap((step) => step.people)
    return [...new Map(people.map((person) => [person.id, person])).values()]
  }

  private async findOrThrow(id: string): Promise<IncidentDocument> {
    const incident = await IncidentModel.findOne({ _id: id, isActive: true })
    if (!incident) throw new AppError(404, 'NOT_FOUND', 'Incidencia no encontrada')
    // Incidencias anteriores a esta versión: se completan al leerlas
    if (incident.escalationChain.length === 0) {
      incident.guardiaId = incident.originGroupId
      incident.escalationChain = await buildChain(incident.originGroupId).catch(() => [])
    }
    return incident
  }

  private legacyDefaults({ guardiaId, escalationChain }: IncidentDocument) {
    return { guardiaId, escalationChain }
  }

  private toDetail(
    actor: AuthUser,
    incident: IncidentDocument,
    steps: EscalationStepWithPeople[],
  ): IncidentDetail {
    const { _id, __v, participantIds, isActive, pendingNotices, timeline, ...fields } =
      incident.toObject()
    const detail = {
      ...fields,
      id: _id.toString(),
      escalationChain: steps,
      timeline: timeline.map(({ _id: eventId, ...event }) => ({
        ...event,
        id: eventId.toString(),
      })),
      actions: allowedActions(incident, steps, actor),
    }
    // Express convierte fechas e identificadores en texto al responder
    return detail as unknown as IncidentDetail
  }

  private async assertCanCreate(actor: AuthUser, guardiaId: string): Promise<void> {
    if (['superadmin', 'responsable_cliente', 'responsable_grupo'].includes(actor.role)) return
    if (actor.groupId === guardiaId) return
    const belongs = await NodoModel.exists({
      _id: guardiaId,
      tipo: 'guardia',
      $or: [{ miembros: actor.id }, { responsables: actor.id }],
    })
    if (!belongs) {
      throw new AppError(403, 'FORBIDDEN', 'No puedes crear una incidencia para esta guardia')
    }
  }
}
