import { z } from 'zod'

const vacioAUndefined = (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v)

const booleano = z.preprocess(
  (v) => (v === 'true' ? true : v === 'false' ? false : v),
  z.boolean('Valor de publicado inválido')
)

const CATEGORIAS = ['SEGREGACION', 'COMPOSTAJE', 'RECICLAJE', 'OTRO']

export const recursoSchema = z.object({
  titulo: z.string('Indica el título').trim()
    .min(3, 'El título debe tener al menos 3 caracteres')
    .max(200, 'El título no puede superar 200 caracteres'),
  descripcion: z.preprocess(vacioAUndefined,
    z.string().trim().max(1000, 'La descripción no puede superar 1000 caracteres').optional()),
  categoria: z.string('Indica la categoría')
    .transform((v) => v.trim().toUpperCase())
    .pipe(z.enum(CATEGORIAS, 'Categoría inválida')),
  enlace: z.preprocess(vacioAUndefined,
    z.string().trim().max(500, 'El enlace es demasiado largo')
      .refine((v) => /^https?:\/\/\S+$/i.test(v), 'El enlace debe empezar con http:// o https://')
      .optional()),
  publicado: z.preprocess(vacioAUndefined, booleano.optional()),
})

export const publicarSchema = z.object({ publicado: booleano })

export const filtrosRecursoSchema = z.object({
  categoria: z.string()
    .transform((v) => v.trim().toUpperCase())
    .pipe(z.enum(CATEGORIAS, 'Categoría inválida')).optional(),
  buscar: z.string().trim().max(100).optional(),
})