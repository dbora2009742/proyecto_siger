import { Router } from 'express'
import { verificarToken, autorizar } from '../middlewares/auth.middleware.js'
import { pendientes, misPesajes, listar, registrar, anular } from '../controllers/pesajes.controller.js'

const router = Router()
router.use(verificarToken)

const ADMIN = 'ADMIN_FISCALIZADOR'
const BALANZA = 'OPERADOR_BALANZA'

router.get('/pendientes',     autorizar(BALANZA, ADMIN), pendientes)
router.get('/mios',           autorizar(BALANZA), misPesajes)
router.get('/',               autorizar(ADMIN), listar)
router.post('/servicio/:id',  autorizar(BALANZA), registrar)
router.post('/:id/anular',    autorizar(ADMIN), anular)

export default router