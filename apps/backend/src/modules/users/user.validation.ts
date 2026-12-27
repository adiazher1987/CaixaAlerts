import Joi from 'joi'
import {
  ROLE_ESCALATION_LEVEL,
  type CreateUserDto,
  type UpdateUserDto,
} from '@caixalertas/types'
import { objectId } from '../../utils/validation'

// bcrypt ignora todo lo que pase de 72 bytes
export const passwordRule = () => Joi.string().min(12).max(72, 'utf8')

const role = () => Joi.string().valid(...Object.keys(ROLE_ESCALATION_LEVEL))
const phone = () => Joi.string().trim().max(20).allow('')

export const createUserSchema = Joi.object<CreateUserDto>({
  email: Joi.string().email().lowercase().max(254).required(),
  password: passwordRule().required(),
  name: Joi.string().trim().min(2).max(120).required(),
  phone: phone(),
  role: role().required(),
  groupId: objectId(),
})

export const updateUserSchema = Joi.object<UpdateUserDto>({
  name: Joi.string().trim().min(2).max(120),
  phone: phone(),
  role: role(),
  groupId: objectId(),
  isActive: Joi.boolean(),
  password: passwordRule(),
}).min(1)

export const listUsersSchema = Joi.object<{ groupId?: string }>({ groupId: objectId() })
