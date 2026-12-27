import { Router } from 'express'
import { authenticate, authorize } from '../../middleware/auth.middleware'
import { sendCreated, sendNoContent, sendSuccess } from '../../utils/responses'
import { idParams, parse } from '../../utils/validation'
import { EstructuraService } from './estructura.service'
import { createNodoSchema, updateNodoSchema } from './estructura.validation'

const router = Router()
const service = new EstructuraService()
const canEdit = authorize('superadmin', 'responsable_grupo')

router.use(authenticate)

router.get('/', async (_req, res) => {
  sendSuccess(res, await service.getTree())
})

router.get('/:id', async (req, res) => {
  sendSuccess(res, await service.getById(parse(idParams, req.params).id))
})

router.post('/', canEdit, async (req, res) => {
  sendCreated(res, await service.create(parse(createNodoSchema, req.body)))
})

router.patch('/:id', canEdit, async (req, res) => {
  const { id } = parse(idParams, req.params)
  sendSuccess(res, await service.update(id, parse(updateNodoSchema, req.body)))
})

router.delete('/:id', authorize('superadmin'), async (req, res) => {
  await service.delete(parse(idParams, req.params).id)
  sendNoContent(res)
})

export default router
