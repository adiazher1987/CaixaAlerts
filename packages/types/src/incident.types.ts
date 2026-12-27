// ─── Severidad ───────────────────────────────────────────────────────────────
export type IncidentSeverity = 'P1' | 'P2' | 'P3' | 'P4'

// SLA en minutos por severidad
export const SEVERITY_SLA_MINUTES: Record<IncidentSeverity, number> = {
  P1: 240, // 4h
  P2: 480, // 8h
  P3: 1440, // 24h
  P4: 4320, // 72h
}

// ─── Estado ──────────────────────────────────────────────────────────────────
export type IncidentStatus =
  | 'open' // Avisada, pendiente de que alguien la atienda
  | 'acknowledged' // Solo en incidencias antiguas; equivale a `open`
  | 'in_progress' // Alguien la está atendiendo
  | 'escalated' // Subida de nivel, pendiente de que ese nivel la atienda
  | 'resolved'
  | 'closed'

export const ACTIVE_STATUSES: IncidentStatus[] = [
  'open',
  'acknowledged',
  'in_progress',
  'escalated',
]

// ─── Escalado ────────────────────────────────────────────────────────────────
/** 1 es la guardia; cada nivel sube un paso en su árbol. */
export type EscalationLevel = number

/** Grupo de personas del nodo al que se avisa en ese nivel. */
export type EscalationGroup = 'miembros' | 'responsables' | 'contactosAlerta'

export interface EscalationStep {
  level: EscalationLevel
  nodeId: string
  name: string
  group: EscalationGroup
}

export interface EscalationStepWithPeople extends EscalationStep {
  people: { id: string; name: string }[]
}

// ─── Historial ───────────────────────────────────────────────────────────────
export type TimelineEventType =
  | 'created'
  | 'taken'
  | 'escalated'
  | 'transferred' // Pasa a otra guardia
  | 'severity_changed'
  | 'comment'
  | 'resolved'
  | 'reopened'
  | 'closed'

export type NoteCategory = 'comment' | 'hypothesis' | 'action' | 'finding'

export interface TimelineMetadata {
  category?: NoteCategory
  fromLevel?: EscalationLevel
  toLevel?: EscalationLevel
  levelName?: string
  /** Niveles sin personas activas por los que se ha pasado de largo. */
  skippedLevels?: EscalationLevel[]
  fromGuardia?: string
  toGuardia?: string
  fromSeverity?: IncidentSeverity
  toSeverity?: IncidentSeverity
  rootCause?: string
  preventiveActions?: string
  /** Nombres de las personas avisadas. */
  notified?: string[]
}

/** El historial solo crece: ninguna ruta edita ni borra eventos. */
export interface TimelineEvent {
  id: string
  type: TimelineEventType
  userId: string
  userName: string
  /** Texto escrito por la persona: nota, motivo o solución. */
  message: string
  metadata?: TimelineMetadata
  createdAt: string
}

// ─── Incidencia ──────────────────────────────────────────────────────────────
export interface Incident {
  id: string
  title: string
  description: string
  application?: string
  severity: IncidentSeverity
  status: IncidentStatus
  /** Cambia con cada acción. Evita que dos personas decidan a la vez. */
  version: number
  /** Guardia que la recibió al crearse. */
  originGroupId: string
  /** Guardia que la gestiona ahora. */
  guardiaId: string
  /** Todas las guardias por las que ha pasado. */
  involvedGroupIds: string[]
  /** Copia de la cadena de la guardia actual: mover el árbol no afecta a incidencias abiertas. */
  escalationChain: EscalationStep[]
  currentEscalationLevel: EscalationLevel
  createdById: string
  assignedToId?: string
  assignedToName?: string
  resolvedAt?: string
  resolutionSummary?: string
  closedAt?: string
  slaDeadline: string
  slaBreached: boolean
  externalCallerId?: string
  externalCallerPhone?: string
  createdAt: string
  updatedAt: string
}

export type IncidentAction =
  | 'take'
  | 'escalate'
  | 'transfer'
  | 'change_severity'
  | 'comment'
  | 'resolve'
  | 'reopen'
  | 'close'

export interface IncidentDetail extends Omit<Incident, 'escalationChain'> {
  escalationChain: EscalationStepWithPeople[]
  timeline: TimelineEvent[]
  /** Lo que puede hacer quien consulta. Lo decide el servidor. */
  actions: IncidentAction[]
}

// ─── DTOs ────────────────────────────────────────────────────────────────────
export interface CreateIncidentDto {
  title: string
  description: string
  application: string
  severity: IncidentSeverity
  originGroupId: string
  externalCallerId?: string
  externalCallerPhone?: string
}

/** `version` es la que se veía en pantalla al decidir. Si ya no es la vigente, responde 409. */
export interface VersionedDto {
  version: number
}

export interface ReasonDto extends VersionedDto {
  reason: string
}

export interface TransferIncidentDto extends ReasonDto {
  guardiaId: string
}

export interface ChangeSeverityDto extends ReasonDto {
  severity: IncidentSeverity
}

export interface ResolveIncidentDto extends VersionedDto {
  resolutionSummary: string
  rootCause?: string
  preventiveActions?: string
}

export interface AddCommentDto {
  message: string
  category: NoteCategory
}

// ─── Filtros para listados ────────────────────────────────────────────────────
export interface IncidentFilters {
  status?: IncidentStatus | IncidentStatus[]
  severity?: IncidentSeverity | IncidentSeverity[]
  groupId?: string
  /** Solo aquellas en las que participa quien consulta. */
  mine?: boolean
  dateFrom?: string
  dateTo?: string
  slaBreached?: boolean
  search?: string
  page?: number
  limit?: number
}

export interface PaginatedResult<T> {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}
