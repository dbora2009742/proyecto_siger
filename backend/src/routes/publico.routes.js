import { Router } from 'express'
import { listarPublico, registrarVista } from '../controllers/recursos.controller.js'

const router = Router()

router.get('/aula', listarPublico)
router.post('/aula/:id/vista', registrarVista)

export default router