import { Router } from 'express'
import { verificarToken, autorizar } from '../middlewares/auth.middleware.js'
import {
  getCierres, postDictamen, getIncidencias, postEstadoIncidencia, getValoraciones,
} from '../controllers/fiscalizacion.controller.js'

const router = Router()

router.use(verificarToken, autorizar('ADMIN_FISCALIZADOR'))

router.get('/cierres', getCierres)
router.post('/cierres/:id/dictamen', postDictamen)

router.get('/incidencias', getIncidencias)
router.post('/incidencias/:id/estado', postEstadoIncidencia)

router.get('/valoraciones', getValoraciones)

export default router
