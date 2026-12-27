import {
  ACTIVE_STATUSES,
  type EscalationStepWithPeople,
  type IncidentAction,
  type IncidentStatus,
} from '@caixalertas/types'
import type { AuthUser } from '../../middleware/auth.middleware'
import { nextStep } from './incident.escalation'

interface IncidentState {
  status: IncidentStatus
  currentEscalationLevel: number
  assignedToId?: { toString(): string } | undefined
  participantIds: { toString(): string }[]
}

/**
 * Qué puede hacer cada persona. Consultar puede cualquiera con sesión.
 * - Escalar: solo el nivel actual, que es quien decide si sube.
 * - Gestionar: los niveles ya avisados de la guardia actual.
 * - Anotar: además, quien ya participó, por ejemplo la guardia que la traspasó.
 * - `superadmin` puede desbloquear cualquier incidencia.
 */
export const allowedActions = (
  incident: IncidentState,
  steps: EscalationStepWithPeople[],
  actor: AuthUser,
): IncidentAction[] => {
  if (actor.role === 'readonly' || incident.status === 'closed') return []

  const isSuperadmin = actor.role === 'superadmin'
  const level = incident.currentEscalationLevel
  const isIn = (step: EscalationStepWithPeople) => step.people.some(({ id }) => id === actor.id)
  const isCurrentLevel = isSuperadmin || steps.some((step) => step.level === level && isIn(step))
  const canManage = isSuperadmin || steps.some((step) => step.level <= level && isIn(step))
  const isParticipant =
    canManage || incident.participantIds.some((id) => id.toString() === actor.id)

  const actions: IncidentAction[] = isParticipant ? ['comment'] : []
  if (incident.status === 'resolved') {
    return canManage ? [...actions, 'reopen', 'close'] : actions
  }
  if (!ACTIVE_STATUSES.includes(incident.status)) return actions

  const isMine = incident.assignedToId?.toString() === actor.id
  // Tras escalar debe atenderla el nuevo nivel; en curso, cualquiera de los avisados puede relevar
  if (incident.status === 'in_progress' ? canManage && !isMine : isCurrentLevel)
    actions.push('take')
  if (isCurrentLevel && nextStep(steps, level)) actions.push('escalate')
  if (canManage) actions.push('transfer', 'change_severity', 'resolve')
  return actions
}
