import type { CreateUserDto, UpdateUserDto } from '@caixalertas/types'
import type { AuthUser } from '../../middleware/auth.middleware'
import { AppError } from '../../middleware/errorHandler.middleware'
import type { SessionService } from '../sessions/session.service'
import { UserModel } from './user.model'
import { assertCanManageRole, assertCanManageUser, groupScope } from './user.policy'

export class UserService {
  constructor(private readonly sessions: SessionService) {}

  async list(actor: AuthUser, requestedGroupId?: string) {
    const groupId = groupScope(actor) ?? requestedGroupId
    const users = await UserModel.find(groupId ? { groupId } : {}).sort({ createdAt: -1 })
    return users.map((user) => user.toJSON())
  }

  async getById(actor: AuthUser, id: string) {
    const user = await this.findOrThrow(id)
    if (actor.id !== id) assertCanManageUser(actor, user)
    return user.toJSON()
  }

  async create(actor: AuthUser, dto: CreateUserDto) {
    assertCanManageRole(actor, dto.role)
    const { password, ...data } = dto
    const groupId = groupScope(actor) ?? dto.groupId
    // El hook pre('save') del modelo calcula el hash
    const user = await UserModel.create({
      ...data,
      ...(groupId ? { groupId } : {}),
      passwordHash: password,
    })
    return user.toJSON()
  }

  async update(actor: AuthUser, id: string, dto: UpdateUserDto) {
    const user = await this.findOrThrow(id)
    assertCanManageUser(actor, user)
    if (dto.role) assertCanManageRole(actor, dto.role)
    if (dto.groupId && groupScope(actor) && dto.groupId !== actor.groupId) {
      throw new AppError(403, 'FORBIDDEN', 'No puedes mover usuarios a otro grupo')
    }
    if (dto.isActive === false) this.assertNotSelf(actor, id)

    const { password, ...data } = dto
    user.set(data)
    if (password) user.passwordHash = password
    await user.save()

    if (password || dto.isActive === false) await this.sessions.revokeAllForUser(id)
    return user.toJSON()
  }

  async deactivate(actor: AuthUser, id: string): Promise<void> {
    this.assertNotSelf(actor, id)
    const user = await this.findOrThrow(id)
    assertCanManageUser(actor, user)
    user.isActive = false
    await user.save()
    await this.sessions.revokeAllForUser(id)
  }

  async unlock(actor: AuthUser, id: string) {
    const user = await this.findOrThrow(id)
    assertCanManageUser(actor, user)
    user.set({ loginAttempts: 0, lockedUntil: undefined })
    await user.save()
    return user.toJSON()
  }

  private assertNotSelf(actor: AuthUser, id: string): void {
    if (actor.id === id) {
      throw new AppError(400, 'BAD_REQUEST', 'No puedes desactivar tu propia cuenta')
    }
  }

  private async findOrThrow(id: string) {
    const user = await UserModel.findById(id)
    if (!user) throw new AppError(404, 'NOT_FOUND', 'Usuario no encontrado')
    return user
  }
}
