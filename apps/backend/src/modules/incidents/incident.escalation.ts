import type { Types } from 'mongoose'
import type { EscalationStepWithPeople } from '@caixalertas/types'
import { AppError } from '../../middleware/errorHandler.middleware'
import { NodoModel } from '../estructura/estructura.model'
import { UserModel } from '../users/user.model'
import type { IEscalationStep } from './incident.model'

type Id = Types.ObjectId | string

/** Cadena de una guardia: sus miembros, sus responsables y los contactos de cada nodo superior. */
export const buildChain = async (guardiaId: Id): Promise<IEscalationStep[]> => {
  const guardia = await NodoModel.findOne({ _id: guardiaId, tipo: 'guardia' })
  if (!guardia) throw new AppError(404, 'NOT_FOUND', 'Guardia no encontrada')

  const { _id: nodeId, nombre: name } = guardia
  const chain: IEscalationStep[] = [
    { level: 1, nodeId, name, group: 'miembros' },
    { level: 2, nodeId, name, group: 'responsables' },
  ]
  const visited = new Set([guardia.id])
  let parentId = guardia.parentId
  while (parentId && !visited.has(parentId.toString())) {
    const parent = await NodoModel.findById(parentId)
    if (!parent) break
    visited.add(parent.id)
    chain.push({
      level: chain.length + 1,
      nodeId: parent._id,
      name: parent.nombre,
      group: 'contactosAlerta',
    })
    parentId = parent.parentId
  }
  return chain
}

/** Las personas se leen ahora: un cambio de equipo afecta también a incidencias abiertas. */
export const withPeople = async (chain: IEscalationStep[]): Promise<EscalationStepWithPeople[]> => {
  const nodes = await NodoModel.find({ _id: { $in: chain.map((step) => step.nodeId) } })
  const userIdsOf = (step: IEscalationStep): string[] =>
    nodes.find((node) => node._id.equals(step.nodeId))?.[step.group].map((id) => id.toString()) ??
    []

  const users = await UserModel.find({
    _id: { $in: chain.flatMap(userIdsOf) },
    isActive: true,
    // Quien solo consulta no puede actuar: avisarle dejaría la incidencia parada
    role: { $ne: 'readonly' },
  }).select('name')
  const names = new Map(users.map((user) => [user.id, user.name]))

  return chain.map((step) => ({
    level: step.level,
    nodeId: step.nodeId.toString(),
    name: step.name,
    group: step.group,
    people: [...new Set(userIdsOf(step))].flatMap((id) => {
      const name = names.get(id)
      return name ? [{ id, name }] : []
    }),
  }))
}

/** Siguiente nivel con alguien a quien avisar. */
export const nextStep = (
  steps: EscalationStepWithPeople[],
  currentLevel: number,
): EscalationStepWithPeople | undefined =>
  steps.find((step) => step.level > currentLevel && step.people.length > 0)

/**
 * Primer nivel al llegar a una guardia: sus miembros o, si no hay, sus responsables.
 * Nunca un nivel superior: recibir una incidencia no es escalarla.
 */
export const entryStep = (
  steps: EscalationStepWithPeople[],
): EscalationStepWithPeople | undefined =>
  nextStep(
    steps.filter((step) => step.group !== 'contactosAlerta'),
    0,
  )
