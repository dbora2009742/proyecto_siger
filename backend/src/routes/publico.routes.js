import { Router } from 'express'
import { listarPublico, registrarVista } from '../controllers/recursos.controller.js'
import { qr, serviciosHoy, valorar } from '../controllers/publico.controller.js'

const router = Router()

router.get('/aula', listarPublico)
router.post('/aula/:id/vista', registrarVista)
router.get('/qr/:codigo', qr)
router.get('/servicios-hoy', serviciosHoy)
router.post('/valoraciones', valorar)

export default router