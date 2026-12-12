import { Router } from 'express'
import { verificarToken, autorizar } from '../middlewares/auth.middleware.js'
import { getSeguimiento, finalizarForzado } from '../controllers/seguimiento.controller.js'

const router = Router()
router.use(verificarToken, autorizar('ADMIN_FISCALIZADOR'))

router.get('/', getSeguimiento)
router.post('/:id/finalizar-forzado', finalizarForzado)

export default router