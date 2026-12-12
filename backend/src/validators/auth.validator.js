import { z } from 'zod'

export const loginSchema = z.object({
  correo: z.string().trim().toLowerCase().email('Correo inválido'),
  password: z.string().min(1, 'La contraseña es obligatoria'),
})