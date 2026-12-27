import type { Request, Response } from 'express'
import { currentUser } from '../../middleware/auth.middleware'
import { sendCreated, sendNoContent, sendSuccess } from '../../utils/responses'
import { idParams, parse } from '../../utils/validation'
import type { UserService } from './user.service'
import { createUserSchema, listUsersSchema, updateUserSchema } from './user.validation'

export class UserController {
  constructor(private readonly service: UserService) {}

  list = async (req: Request, res: Response): Promise<void> => {
    const { groupId } = parse(listUsersSchema, req.query)
    sendSuccess(res, await this.service.list(currentUser(req), groupId))
  }

  getById = async (req: Request, res: Response): Promise<void> => {
    const { id } = parse(idParams, req.params)
    sendSuccess(res, await this.service.getById(currentUser(req), id))
  }

  create = async (req: Request, res: Response): Promise<void> => {
    const dto = parse(createUserSchema, req.body)
    sendCreated(res, await this.service.create(currentUser(req), dto))
  }

  update = async (req: Request, res: Response): Promise<void> => {
    const { id } = parse(idParams, req.params)
    const dto = parse(updateUserSchema, req.body)
    sendSuccess(res, await this.service.update(currentUser(req), id, dto))
  }

  unlock = async (req: Request, res: Response): Promise<void> => {
    const { id } = parse(idParams, req.params)
    sendSuccess(res, await this.service.unlock(currentUser(req), id))
  }

  deactivate = async (req: Request, res: Response): Promise<void> => {
    const { id } = parse(idParams, req.params)
    await this.service.deactivate(currentUser(req), id)
    sendNoContent(res)
  }
}
