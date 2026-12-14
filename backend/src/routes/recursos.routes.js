import { Router } from 'express'
import { verificarToken, autorizar } from '../middlewares/auth.middleware.js'
import { subirImagenRecurso } from '../middlewares/upload.middleware.js'
import {
  listarAdmin, crear, actualizar, cambiarPublicado, eliminar,
} from '../controllers/recursos.controller.js'

const router = Router()
router.use(verificarToken, autorizar('ADMIN_FISCALIZADOR'))

router.get('/', listarAdmin)
router.post('/', subirImagenRecurso, crear)
router.put('/:id', subirImagenRecurso, actualizar)
router.patch('/:id/publicar', cambiarPublicado)
router.delete('/:id', eliminar)

export default router