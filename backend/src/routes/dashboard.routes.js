import { Router } from 'express'
// ↓ Copia estos imports tal cual están en fiscalizacion.routes.js
import { verificarToken, autorizar } from '../middlewares/auth.middleware.js'
import * as controller from '../controllers/dashboard.controller.js'

const router = Router()

router.use(verificarToken, autorizar('ADMIN_FISCALIZADOR'))

router.get('/resumen', controller.resumen)

export default router