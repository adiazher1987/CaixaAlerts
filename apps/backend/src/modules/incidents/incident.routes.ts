import { Router } from 'express'
import { authenticate, authorize, currentUser } from '../../middleware/auth.middleware'
import { sendCreated, sendSuccess } from '../../utils/responses'
import { idParams, parse } from '../../utils/validation'
import { NotificationService } from '../notifications/notification.service'
import { sessionService } from '../sessions/session.service'
import { IncidentService } from './incident.service'
import {
  commentSchema,
  createIncidentSchema,
  listIncidentsSchema,
  reasonSchema,
  resolveSchema,
  severitySchema,
  transferSchema,
  versionedSchema,
} from './incident.validation'

const router = Router()
const service = new IncidentService(new NotificationService(sessionService))
const incidentId = (params: unknown): string => parse(idParams, params).id

router.use(authenticate)

router.get('/', async (req, res) => {
  sendSuccess(res, await service.list(currentUser(req), parse(listIncidentsSchema, req.query)))
})
router.get('/:id', async (req, res) => {
  sendSuccess(res, await service.getById(currentUser(req), incidentId(req.params)))
})

// Consultar puede cualquiera; a partir de aquí decide `incident.policy.ts` para cada incidencia
router.use(
  authorize(
    'miembro_guardia',
    'responsable_guardia',
    'responsable_grupo',
    'responsable_cliente',
    'superadmin',
  ),
)

router.post('/', async (req, res) => {
  sendCreated(res, await service.create(currentUser(req), parse(createIncidentSchema, req.body)))
})
router.post('/:id/take', async (req, res) => {
  const dto = parse(versionedSchema, req.body)
  sendSuccess(res, await service.take(currentUser(req), incidentId(req.params), dto))
})
router.post('/:id/escalate', async (req, res) => {
  const dto = parse(reasonSchema, req.body)
  sendSuccess(res, await service.escalate(currentUser(req), incidentId(req.params), dto))
})
router.post('/:id/transfer', async (req, res) => {
  const dto = parse(transferSchema, req.body)
  sendSuccess(res, await service.transfer(currentUser(req), incidentId(req.params), dto))
})
router.post('/:id/severity', async (req, res) => {
  const dto = parse(severitySchema, req.body)
  sendSuccess(res, await service.changeSeverity(currentUser(req), incidentId(req.params), dto))
})
router.post('/:id/comments', async (req, res) => {
  const dto = parse(commentSchema, req.body)
  sendSuccess(res, await service.addComment(currentUser(req), incidentId(req.params), dto))
})
router.post('/:id/resolve', async (req, res) => {
  const dto = parse(resolveSchema, req.body)
  sendSuccess(res, await service.resolve(currentUser(req), incidentId(req.params), dto))
})
router.post('/:id/reopen', async (req, res) => {
  const dto = parse(reasonSchema, req.body)
  sendSuccess(res, await service.reopen(currentUser(req), incidentId(req.params), dto))
})
router.post('/:id/close', async (req, res) => {
  const dto = parse(versionedSchema, req.body)
  sendSuccess(res, await service.close(currentUser(req), incidentId(req.params), dto))
})

export default router
