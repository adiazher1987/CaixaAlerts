import mongoose, { Schema, type HydratedDocument, type Types } from 'mongoose'
import {
  SEVERITY_SLA_MINUTES,
  type EscalationGroup,
  type IncidentSeverity,
  type IncidentStatus,
  type NotificationData,
  type NotificationType,
  type TimelineEventType,
  type TimelineMetadata,
} from '@caixalertas/types'

export interface IEscalationStep {
  level: number
  nodeId: Types.ObjectId
  name: string
  group: EscalationGroup
}

export interface ITimelineEvent {
  _id: Types.ObjectId
  type: TimelineEventType
  userId: Types.ObjectId
  userName: string
  message: string
  metadata?: TimelineMetadata
  createdAt: Date
}

/** Aviso guardado junto al cambio que lo provoca, hasta que se reparte a cada persona. */
export interface IPendingNotice {
  _id: Types.ObjectId
  userIds: Types.ObjectId[]
  type: NotificationType
  title: string
  body: string
  data: NotificationData
}

export interface IIncident {
  title: string
  description: string
  application?: string
  severity: IncidentSeverity
  status: IncidentStatus
  version: number
  originGroupId: Types.ObjectId
  guardiaId: Types.ObjectId
  involvedGroupIds: Types.ObjectId[]
  escalationChain: IEscalationStep[]
  currentEscalationLevel: number
  /** Quien la creó y todas las personas avisadas hasta ahora. */
  participantIds: Types.ObjectId[]
  createdById: Types.ObjectId
  assignedToId?: Types.ObjectId
  assignedToName?: string
  resolvedAt?: Date
  resolutionSummary?: string
  closedAt?: Date
  slaDeadline: Date
  slaBreached: boolean
  externalCallerId?: string
  externalCallerPhone?: string
  timeline: ITimelineEvent[]
  pendingNotices: IPendingNotice[]
  isActive: boolean
  createdAt: Date
  updatedAt: Date
}

export type IncidentDocument = HydratedDocument<IIncident>

/** El plazo cuenta siempre desde la creación, también al cambiar la prioridad. */
export const slaDeadlineFor = (severity: IncidentSeverity, createdAt: Date): Date =>
  new Date(createdAt.getTime() + SEVERITY_SLA_MINUTES[severity] * 60_000)

const nodo = { type: Schema.Types.ObjectId, ref: 'NodoEstructura' }
const user = { type: Schema.Types.ObjectId, ref: 'User' }

const stepSchema = new Schema<IEscalationStep>(
  {
    level: { type: Number, required: true },
    nodeId: { ...nodo, required: true },
    name: { type: String, required: true },
    group: { type: String, enum: ['miembros', 'responsables', 'contactosAlerta'], required: true },
  },
  { _id: false },
)

const timelineSchema = new Schema<ITimelineEvent>({
  type: { type: String, required: true },
  userId: { ...user, required: true },
  userName: { type: String, required: true },
  message: { type: String, default: '' },
  metadata: { type: Schema.Types.Mixed },
  createdAt: { type: Date, required: true },
})

const pendingNoticeSchema = new Schema<IPendingNotice>({
  userIds: { type: [user], required: true },
  type: { type: String, required: true },
  title: { type: String, required: true },
  body: { type: String, required: true },
  data: { type: Schema.Types.Mixed, required: true },
})

const incidentSchema = new Schema<IIncident>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, required: true },
    application: { type: String, trim: true },
    severity: { type: String, enum: ['P1', 'P2', 'P3', 'P4'], required: true },
    status: {
      type: String,
      enum: ['open', 'acknowledged', 'in_progress', 'escalated', 'resolved', 'closed'],
      default: 'open',
    },
    version: { type: Number, default: 0 },
    originGroupId: { ...nodo, required: true },
    guardiaId: { ...nodo, required: true, index: true },
    involvedGroupIds: [nodo],
    escalationChain: [stepSchema],
    currentEscalationLevel: { type: Number, min: 1, default: 1 },
    participantIds: { type: [user], index: true },
    createdById: { ...user, required: true },
    assignedToId: user,
    assignedToName: { type: String },
    resolvedAt: { type: Date },
    resolutionSummary: { type: String },
    closedAt: { type: Date },
    slaDeadline: { type: Date, required: true },
    slaBreached: { type: Boolean, default: false },
    externalCallerId: { type: String },
    externalCallerPhone: { type: String },
    timeline: [timelineSchema],
    pendingNotices: [pendingNoticeSchema],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
)

incidentSchema.index({ status: 1, createdAt: -1 })
incidentSchema.index({ slaBreached: 1, slaDeadline: 1 })

incidentSchema.index({ 'pendingNotices._id': 1 }, { sparse: true })

export const IncidentModel = mongoose.model<IIncident>('Incident', incidentSchema)
