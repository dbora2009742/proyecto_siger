import { Router } from 'express'
import { listarPublico, registrarVista } from '../controllers/recursos.controller.js'
import { qr, serviciosHoy, valorar, camiones } from '../controllers/publico.controller.js'

const router = Router()

router.get('/aula', listarPublico)
router.post('/aula/:id/vista', registrarVista)
router.get('/qr/:codigo', qr)
router.get('/servicios-hoy', serviciosHoy)
router.post('/valoraciones', valorar)
router.get('/camiones', camiones)

export default router