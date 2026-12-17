import { z } from 'zod'

const ROLES = ['ADMIN_FISCALIZADOR', 'RESPONSABLE_RUTA', 'OPERADOR_BALANZA']
const CATEGORIAS = ['A-IIIa', 'A-IIIb', 'A-IIIc']

const t = (v) => String(v ?? '').trim()

// Construye el esquema; la contraseña es obligatoria solo al crear
const crearEsquemaUsuario = (passwordObligatoria) =>
  z.looseObject({}).superRefine((d, ctx) => {
    const error = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message })

    const nombre = t(d.nombres_apellidos)
    const dni = t(d.dni)
    const correo = t(d.correo)
    const telefono = t(d.telefono)
    const password = d.password == null ? '' : String(d.password)

    if (!nombre) error('nombres_apellidos', 'El nombre es obligatorio')
    else if (nombre.length > 150) error('nombres_apellidos', 'El nombre admite máximo 150 caracteres')

    if (!/^\d{8}$/.test(dni)) error('dni', 'El DNI debe tener exactamente 8 dígitos')

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) error('correo', 'El correo no es válido')
    else if (correo.length > 120) error('correo', 'El correo admite máximo 120 caracteres')

    if (telefono && !/^9\d{8}$/.test(telefono)) {
      error('telefono', 'El teléfono debe tener 9 dígitos y empezar con 9')
    }

    if (!ROLES.includes(d.rol)) error('rol', 'El rol no es válido')

    if (passwordObligatoria && !password) error('password', 'La contraseña es obligatoria')
    else if (password && password.length < 8) error('password', 'La contraseña debe tener mínimo 8 caracteres')

    if (d.rol === 'RESPONSABLE_RUTA') {
      const licencia = t(d.nro_licencia)
      if (!licencia || !CATEGORIAS.includes(t(d.licencia_categoria))) {
        error('nro_licencia', 'El responsable de ruta requiere categoría y número de licencia')
      } else if (licencia.length > 20) {
        error('nro_licencia', 'El número de licencia admite máximo 20 caracteres')
      }
    }

    if (d.rol === 'OPERADOR_BALANZA' && t(d.punto_asignado).length > 100) {
      error('punto_asignado', 'El punto asignado admite máximo 100 caracteres')
    }
  })

export const crearUsuarioSchema = crearEsquemaUsuario(true)
export const editarUsuarioSchema = crearEsquemaUsuario(false)

// PATCH /:id/estado
export const estadoUsuarioSchema = z.looseObject({
  activo: z.boolean({ error: 'El campo "activo" debe ser verdadero o falso' }),
})