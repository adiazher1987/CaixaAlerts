import Joi from 'joi'
import { AppError } from '../middleware/errorHandler.middleware'

export const objectId = () => Joi.string().hex().length(24)

export const idParams = Joi.object<{ id: string }>({ id: objectId().required() })

/** Valida entrada externa y devuelve solo los campos declarados en el esquema. */
export const parse = <T>(schema: Joi.ObjectSchema<T>, data: unknown): T => {
  const result = schema.validate(data ?? {}, { abortEarly: false })
  if (!result.error) return result.value

  const details: Record<string, string[]> = {}
  for (const { path, message } of result.error.details) {
    const key = path.join('.') || '_'
    details[key] = [...(details[key] ?? []), message]
  }
  throw new AppError(400, 'BAD_REQUEST', result.error.message, details)
}
