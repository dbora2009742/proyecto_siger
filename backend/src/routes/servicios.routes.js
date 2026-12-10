import { Router } from 'express'
import { verificarToken, autorizar } from '../middlewares/auth.middleware.js'
import { subirFotoIncidencia } from '../middlewares/upload.middleware.js'
import {
  getServicios, getServiciosHoy, cancelarServicio, generarServicios,
  iniciarServicio, finalizarServicio, enviarUbicacion,
  getSubzonasServicio, cerrarSubzona, omitirSubzona,
  crearIncidencia, getIncidenciasServicio, getRecorridoServicio,
} from '../controllers/servicios.controller.js'

const router = Router()
router.use(verificarToken)

const ADMIN = 'ADMIN_FISCALIZADOR'
const RESP = 'RESPONSABLE_RUTA'

router.get('/',                autorizar(ADMIN), getServicios)
router.post('/generar',        autorizar(ADMIN), generarServicios)
router.get('/hoy',             autorizar(ADMIN, RESP), getServiciosHoy)
router.post('/:id/cancelar',   autorizar(ADMIN), cancelarServicio)
router.post('/:id/iniciar',    autorizar(ADMIN, RESP), iniciarServicio)
router.post('/:id/finalizar',  autorizar(ADMIN, RESP), finalizarServicio)
router.post('/:id/ubicacion',  autorizar(RESP), enviarUbicacion)

// Asistencia de tachos, cierre de subzonas e incidencias
router.get('/:id/subzonas',                    autorizar(ADMIN, RESP), getSubzonasServicio)
router.post('/:id/subzonas/:idSubzona/cerrar', autorizar(RESP), cerrarSubzona)
router.post('/:id/subzonas/:idSubzona/omitir', autorizar(RESP), omitirSubzona)
router.get('/:id/incidencias',                 autorizar(ADMIN, RESP), getIncidenciasServicio)
router.post('/:id/incidencias',                autorizar(RESP), subirFotoIncidencia, crearIncidencia)
router.get('/:id/recorrido', autorizar(ADMIN, RESP), getRecorridoServicio)

export default router