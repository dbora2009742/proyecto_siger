import { Router } from 'express'
import { verificarToken, autorizar } from '../middlewares/auth.middleware.js'
import { subirFotoIncidencia } from '../middlewares/upload.middleware.js'
import { validar } from '../middlewares/validar.middleware.js'
import {
  iniciarServicioSchema, finalizarServicioSchema, ubicacionSchema,
  cerrarSubzonaSchema, omitirSubzonaSchema, incidenciaSchema,
} from '../validators/servicios.validator.js'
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
router.post('/:id/iniciar',    autorizar(ADMIN, RESP), validar(iniciarServicioSchema), iniciarServicio)
router.post('/:id/finalizar',  autorizar(ADMIN, RESP), validar(finalizarServicioSchema), finalizarServicio)
router.post('/:id/ubicacion',  autorizar(RESP), validar(ubicacionSchema), enviarUbicacion)

// Asistencia de tachos, cierre de subzonas e incidencias
router.get('/:id/subzonas',                    autorizar(ADMIN, RESP), getSubzonasServicio)
router.post('/:id/subzonas/:idSubzona/cerrar', autorizar(RESP), validar(cerrarSubzonaSchema), cerrarSubzona)
router.post('/:id/subzonas/:idSubzona/omitir', autorizar(RESP), validar(omitirSubzonaSchema), omitirSubzona)
router.get('/:id/incidencias',                 autorizar(ADMIN, RESP), getIncidenciasServicio)
router.post('/:id/incidencias',                autorizar(RESP), subirFotoIncidencia, validar(incidenciaSchema), crearIncidencia)
router.get('/:id/recorrido', autorizar(ADMIN, RESP), getRecorridoServicio)

export default router