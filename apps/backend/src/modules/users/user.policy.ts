import { ROLE_ESCALATION_LEVEL, type UserRole } from '@caixalertas/types'
import type { AuthUser } from '../../middleware/auth.middleware'
import { AppError } from '../../middleware/errorHandler.middleware'

const forbidden = () => new AppError(403, 'FORBIDDEN', 'No tienes permiso sobre este usuario')

/** Solo se administran roles inferiores al propio. `superadmin` administra todos. */
export const assertCanManageRole = (actor: AuthUser, role: UserRole): void => {
  if (actor.role === 'superadmin') return
  if (ROLE_ESCALATION_LEVEL[role] >= ROLE_ESCALATION_LEVEL[actor.role]) throw forbidden()
}

/** Grupo al que queda limitado el actor, si lo tiene asignado. */
export const groupScope = (actor: AuthUser): string | undefined =>
  actor.role === 'superadmin' ? undefined : actor.groupId

export const assertCanManageUser = (
  actor: AuthUser,
  target: { role: UserRole; groupId?: { toString(): string } | undefined },
): void => {
  assertCanManageRole(actor, target.role)
  const scope = groupScope(actor)
  if (scope && target.groupId?.toString() !== scope) throw forbidden()
}
