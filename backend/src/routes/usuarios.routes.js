import { Router } from 'express'
import { verificarToken, verificarRol } from '../middlewares/auth.middleware.js'
import { validar } from '../middlewares/validar.middleware.js'
import {
  crearUsuarioSchema, editarUsuarioSchema, estadoUsuarioSchema,
} from '../validators/usuarios.validator.js'
import {
  listarUsuarios,
  crearUsuario,
  editarUsuario,
  cambiarEstado,
  listarAuditoria
} from '../controllers/usuarios.controller.js'

const router = Router()
const soloAdmin = verificarRol(['ADMIN_FISCALIZADOR'])

// ⚠️ /auditoria ANTES de /:id para que no lo intercepte
router.get('/auditoria',    verificarToken, soloAdmin, listarAuditoria)
router.get('/',             verificarToken, soloAdmin, listarUsuarios)
router.post('/',            verificarToken, soloAdmin, validar(crearUsuarioSchema), crearUsuario)
router.put('/:id',          verificarToken, soloAdmin, validar(editarUsuarioSchema), editarUsuario)
router.patch('/:id/estado', verificarToken, soloAdmin, validar(estadoUsuarioSchema), cambiarEstado)

export default router