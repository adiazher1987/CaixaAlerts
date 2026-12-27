import type { IncidentSeverity, EscalationLevel } from './incident.types'

// ─── Tipos de notificación ───────────────────────────────────────────────────
export type NotificationType =
  | 'incident_created'
  | 'incident_acknowledged'
  | 'incident_escalated'
  | 'incident_cross_group'
  | 'incident_resolved'
  | 'incident_closed'
  | 'incident_sla_warning'    // 80% del SLA consumido
  | 'incident_sla_breached'
  | 'auto_escalation_warning' // Aviso antes del auto-escalado
  | 'guardia_starting'        // Tu guardia empieza en X horas
  | 'system'

// ─── Notificación en el centro de notificaciones ─────────────────────────────
export interface Notification {
  id: string
  userId: string
  type: NotificationType
  title: string
  body: string
  data?: NotificationData
  isRead: boolean
  readAt?: string
  createdAt: string
}

// Datos para abrir la incidencia desde el aviso
export interface NotificationData {
  incidentId?: string
  groupId?: string
  severity?: IncidentSeverity
  escalationLevel?: EscalationLevel
}

export interface MarkReadDto {
  notificationIds: string[]
}

export interface NotificationFilters {
  isRead?: boolean
  type?: NotificationType
  page?: number
  limit?: number
}

// ─── Mensaje push ────────────────────────────────────────────────────────────
export interface PushMessage {
  title: string
  body: string
  data?: Record<string, string> // FCM solo acepta strings
}
