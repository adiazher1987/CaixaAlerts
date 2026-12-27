import type { Request, Response } from 'express'
import { currentUser } from '../../middleware/auth.middleware'
import { sendCreated, sendSuccess } from '../../utils/responses'
import { idParams, parse } from '../../utils/validation'
import type { IncidentService } from './incident.service'
import {
  acknowledgeSchema,
  commentSchema,
  createIncidentSchema,
  escalateSchema,
  listIncidentsSchema,
  resolveSchema,
} from './incident.validation'

const incidentId = (req: Request): string => parse(idParams, req.params).id

export class IncidentController {
  constructor(private readonly service: IncidentService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await this.service.list(parse(listIncidentsSchema, req.query)))
  }

  getById = async (req: Request, res: Response): Promise<void> => {
    sendSuccess(res, await this.service.getById(incidentId(req)))
  }

  create = async (req: Request, res: Response): Promise<void> => {
    const user = currentUser(req)
    const dto = parse(createIncidentSchema, req.body)
    sendCreated(
      res,
      await this.service.create(dto, user.id, user.name, user.role, user.groupId),
    )
  }

  acknowledge = async (req: Request, res: Response): Promise<void> => {
    const user = currentUser(req)
    const dto = { ...parse(acknowledgeSchema, req.body), incidentId: incidentId(req) }
    sendSuccess(res, await this.service.acknowledge(dto, user.id, user.name))
  }

  escalate = async (req: Request, res: Response): Promise<void> => {
    const user = currentUser(req)
    const dto = { ...parse(escalateSchema, req.body), incidentId: incidentId(req) }
    sendSuccess(res, await this.service.escalate(dto, user.id, user.name))
  }

  resolve = async (req: Request, res: Response): Promise<void> => {
    const user = currentUser(req)
    const dto = { ...parse(resolveSchema, req.body), incidentId: incidentId(req) }
    sendSuccess(res, await this.service.resolve(dto, user.id, user.name))
  }

  addComment = async (req: Request, res: Response): Promise<void> => {
    const user = currentUser(req)
    const dto = { ...parse(commentSchema, req.body), incidentId: incidentId(req) }
    sendSuccess(res, await this.service.addComment(dto, user.id, user.name))
  }
}
