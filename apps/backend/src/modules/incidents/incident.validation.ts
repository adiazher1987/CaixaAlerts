import Joi from 'joi'
import type {
  AddCommentDto,
  ChangeSeverityDto,
  CreateIncidentDto,
  IncidentFilters,
  ReasonDto,
  ResolveIncidentDto,
  TransferIncidentDto,
  VersionedDto,
} from '@caixalertas/types'
import { objectId } from '../../utils/validation'

const STATUSES = ['open', 'acknowledged', 'in_progress', 'escalated', 'resolved', 'closed']
const SEVERITIES = ['P1', 'P2', 'P3', 'P4']

const severity = () => Joi.string().valid(...SEVERITIES)
const version = Joi.number().integer().min(0).required()
const reason = Joi.string().trim().min(5).max(500).required()

export const createIncidentSchema = Joi.object<CreateIncidentDto>({
  title: Joi.string().trim().min(5).max(200).required(),
  description: Joi.string().trim().min(10).max(2000).required(),
  application: Joi.string().trim().min(1).max(100).required(),
  severity: severity().required(),
  originGroupId: objectId().required(),
  externalCallerId: Joi.string().trim().max(100),
  externalCallerPhone: Joi.string().trim().max(20),
})

export const versionedSchema = Joi.object<VersionedDto>({ version })
export const reasonSchema = Joi.object<ReasonDto>({ version, reason })
export const transferSchema = Joi.object<TransferIncidentDto>({
  version,
  reason,
  guardiaId: objectId().required(),
})
export const severitySchema = Joi.object<ChangeSeverityDto>({
  version,
  reason,
  severity: severity().required(),
})
export const resolveSchema = Joi.object<ResolveIncidentDto>({
  version,
  resolutionSummary: Joi.string().trim().min(10).max(2000).required(),
  rootCause: Joi.string().trim().max(1000),
  preventiveActions: Joi.string().trim().max(1000),
})
export const commentSchema = Joi.object<AddCommentDto>({
  message: Joi.string().trim().min(1).max(5000).required(),
  category: Joi.string().valid('comment', 'hypothesis', 'action', 'finding').default('comment'),
})

export const listIncidentsSchema = Joi.object<IncidentFilters>({
  status: Joi.array()
    .items(Joi.string().valid(...STATUSES))
    .single(),
  severity: Joi.array().items(severity()).single(),
  groupId: objectId(),
  mine: Joi.boolean(),
  dateFrom: Joi.string().isoDate(),
  dateTo: Joi.string().isoDate(),
  slaBreached: Joi.boolean(),
  search: Joi.string().trim().max(100),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
})
