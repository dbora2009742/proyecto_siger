import { Router } from 'express'
import { verificarToken, autorizar } from '../middlewares/auth.middleware.js'
import {
  listarPersonal,
  resumenPersonal,
  crearPersonal,
  editarPersonal,
  cambiarEstadoPersonal,
} from '../controllers/personal.controller.js'

const router = Router()

router.use(verificarToken)
router.use(autorizar('ADMIN_FISCALIZADOR'))

router.get('/resumen',      resumenPersonal)   // antes de /:id
router.get('/',             listarPersonal)
router.post('/',            crearPersonal)
router.put('/:id',          editarPersonal)
router.patch('/:id/estado', cambiarEstadoPersonal)

export default router
