import type { IncidentSeverity, EscalationLevel } from './incident.types'

// ─── Tipos de notificación ───────────────────────────────────────────────────
export type NotificationType =
  | 'incident_created'
  | 'incident_escalated'
  | 'incident_transferred'
  | 'incident_resolved'
  | 'incident_reopened'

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
