import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import dotenv from 'dotenv'
import './config/db.js'
import { UPLOADS_DIR } from './middlewares/upload.middleware.js'
import { rutaNoEncontrada, manejarErrores } from './middlewares/error.middleware.js'
import authRoutes from './routes/auth.routes.js'
import usuariosRoutes from './routes/usuarios.routes.js'
import zonificacionRoutes from './routes/zonificacion.routes.js'
import tachosRoutes from './routes/tachos.routes.js'
import flotaRoutes from './routes/flota.routes.js'
import equiposRoutes from './routes/equipos.routes.js'
import rutasRoutes from './routes/rutas.routes.js'
import personalRoutes from './routes/personal.routes.js'
import serviciosRoutes from './routes/servicios.routes.js'
import seguimientoRoutes from './routes/seguimiento.routes.js'
import recursosRoutes from './routes/recursos.routes.js'
import publicoRoutes from './routes/publico.routes.js'
import pesajesRoutes from './routes/pesajes.routes.js'
import fiscalizacionRoutes from './routes/fiscalizacion.routes.js'
import dashboardRoutes from './routes/dashboard.routes.js'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 3001

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5174',
  credentials: true,
}))
app.use(morgan('dev'))
app.use(express.json())

app.use('/uploads', express.static(UPLOADS_DIR))

app.use('/api/auth', authRoutes)
app.use('/api/usuarios', usuariosRoutes)
app.use('/api/zonificacion', zonificacionRoutes)
app.use('/api/tachos', tachosRoutes)
app.use('/api/flota', flotaRoutes)
app.use('/api/equipos', equiposRoutes)
app.use('/api/rutas', rutasRoutes)
app.use('/api/personal', personalRoutes)
app.use('/api/servicios', serviciosRoutes)
app.use('/api/seguimiento', seguimientoRoutes)
app.use('/api/recursos', recursosRoutes)
app.use('/api/publico', publicoRoutes)
app.use('/api/pesajes', pesajesRoutes)
app.use('/api/fiscalizacion', fiscalizacionRoutes)
app.use('/api/dashboard', dashboardRoutes)

app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    mensaje: 'Servidor SIGER funcionando ✅',
    fecha: new Date().toISOString(),
  })
})

// Siempre al final, después de todas las rutas
app.use(rutaNoEncontrada)
app.use(manejarErrores)

app.listen(PORT, () => {
  console.log(`🚀 Servidor corriendo en http://localhost:${PORT}`)
})
