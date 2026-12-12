import { z } from 'zod'

const fechaReal = (s) => {
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

const entero = z.string().regex(/^\d+$/, 'Debe ser un número entero').transform(Number)

export const filtrosSeguimientoSchema = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Usa el formato AAAA-MM-DD')
    .refine(fechaReal, 'Fecha inexistente').optional(),
  turno: z.string()
    .transform((v) => v.trim().toUpperCase().replace('MANANA', 'MAÑANA'))
    .pipe(z.enum(['MAÑANA', 'TARDE', 'NOCHE'], 'Turno inválido')).optional(),
  estado: z.string()
    .transform((v) => v.trim().toUpperCase())
    .pipe(z.enum(['PROGRAMADO', 'EN_CURSO', 'FINALIZADO', 'CANCELADO', 'NO_EJECUTADO'], 'Estado inválido'))
    .optional(),
  id_equipo: entero.optional(),
  id_ruta: entero.optional(),
})

export const finalizarForzadoSchema = z.object({
  motivo: z.string('Indica el motivo').trim()
    .min(5, 'El motivo debe tener al menos 5 caracteres')
    .max(300, 'El motivo no puede superar 300 caracteres'),
})