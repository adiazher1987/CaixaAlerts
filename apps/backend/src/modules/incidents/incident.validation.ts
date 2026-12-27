import Joi from 'joi'
import type {
  AcknowledgeIncidentDto,
  AddCommentDto,
  CreateIncidentDto,
  EscalateIncidentDto,
  IncidentFilters,
  ResolveIncidentDto,
} from '@caixalertas/types'
import { objectId } from '../../utils/validation'

const STATUSES = ['open', 'acknowledged', 'in_progress', 'escalated', 'resolved', 'closed']
const SEVERITIES = ['P1', 'P2', 'P3', 'P4']

export const createIncidentSchema = Joi.object<CreateIncidentDto>({
  title: Joi.string().trim().min(5).max(200).required(),
  description: Joi.string().trim().min(10).max(2000).required(),
  application: Joi.string().trim().min(1).max(100).required(),
  severity: Joi.string().valid(...SEVERITIES).required(),
  originGroupId: objectId().required(),
  externalCallerId: Joi.string().trim().max(100),
  externalCallerPhone: Joi.string().trim().max(20),
})

// El cliente repite el ID en el cuerpo: se descarta, porque manda el de la URL
const ignoredId = { incidentId: Joi.any().strip() }

export const acknowledgeSchema = Joi.object<Omit<AcknowledgeIncidentDto, 'incidentId'>>({
  ...ignoredId,
  message: Joi.string().trim().max(500),
})

export const escalateSchema = Joi.object<Omit<EscalateIncidentDto, 'incidentId'>>({
  ...ignoredId,
  targetLevel: Joi.number().integer().min(1).max(6).required(),
  reason: Joi.string().trim().min(5).max(500).required(),
  targetGroupId: objectId(),
})

export const resolveSchema = Joi.object<Omit<ResolveIncidentDto, 'incidentId'>>({
  ...ignoredId,
  resolutionSummary: Joi.string().trim().min(10).max(2000).required(),
  rootCause: Joi.string().trim().max(1000),
  preventiveActions: Joi.string().trim().max(1000),
})

export const commentSchema = Joi.object<Omit<AddCommentDto, 'incidentId'>>({
  ...ignoredId,
  message: Joi.string().trim().min(1).max(2000).required(),
})

export const listIncidentsSchema = Joi.object<IncidentFilters>({
  status: Joi.array().items(Joi.string().valid(...STATUSES)).single(),
  severity: Joi.array().items(Joi.string().valid(...SEVERITIES)).single(),
  groupId: objectId(),
  dateFrom: Joi.string().isoDate(),
  dateTo: Joi.string().isoDate(),
  slaBreached: Joi.boolean(),
  search: Joi.string().trim().max(100),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
})
