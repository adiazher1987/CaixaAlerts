import Joi from 'joi'
import type { Aplicacion, CreateNodoDto, UpdateNodoDto } from '@caixalertas/types'
import { objectId } from '../../utils/validation'

const nombre = () => Joi.string().trim().min(1).max(120)
const descripcion = () => Joi.string().trim().max(1000).allow('')
const userIds = () => Joi.array().items(objectId()).unique().max(200)

const aplicacionSchema = Joi.object<Aplicacion>({
  idCliente: Joi.string().trim().min(1).max(100).required(),
  nombre: Joi.string().trim().min(1).max(120).required(),
  descripcion: descripcion(),
})

export const createNodoSchema = Joi.object<CreateNodoDto>({
  nombre: nombre().required(),
  tipo: Joi.string().valid('cliente', 'agrupacion', 'guardia').required(),
  // Solo el cliente puede ser raíz del árbol
  parentId: Joi.when('tipo', {
    is: 'cliente',
    then: Joi.forbidden(),
    otherwise: objectId().required(),
  }),
  descripcion: descripcion(),
})

export const updateNodoSchema = Joi.object<UpdateNodoDto>({
  nombre: nombre(),
  descripcion: descripcion(),
  contactosAlerta: userIds(),
  responsables: userIds(),
  miembros: userIds(),
  aplicaciones: Joi.array().items(aplicacionSchema).max(500),
}).min(1)
