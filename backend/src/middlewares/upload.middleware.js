import multer from 'multer'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export const UPLOADS_DIR = path.resolve(__dirname, '../../uploads')
const DIR_INCIDENCIAS = path.join(UPLOADS_DIR, 'incidencias')
fs.mkdirSync(DIR_INCIDENCIAS, { recursive: true })

const EXTENSION = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, DIR_INCIDENCIAS),
    filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${EXTENSION[file.mimetype]}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    EXTENSION[file.mimetype] ? cb(null, true) : cb(new Error('FORMATO')),
})

const rechazar = (res, mensaje) =>
  res.status(400).json({ ok: false, mensaje, message: mensaje })

/* Campo del formulario: "foto". Deja el archivo en req.file y los textos en req.body */
export const subirFotoIncidencia = (req, res, next) => {
  upload.single('foto')(req, res, (err) => {
    if (!err) return next()
    if (err.code === 'LIMIT_FILE_SIZE') return rechazar(res, 'La foto no puede pesar más de 5 MB.')
    if (err.message === 'FORMATO') return rechazar(res, 'La foto debe ser JPG, PNG o WEBP.')
    console.error('❌ upload:', err)
    return rechazar(res, 'No se pudo recibir la foto.')
  })
}

/* Borra un archivo subido si la operación falla */
export const borrarArchivo = (file) => {
  if (file?.path) fs.unlink(file.path, () => {})
}

/* ───────── Aula Ambiental ───────── */
const DIR_RECURSOS = path.join(UPLOADS_DIR, 'recursos')
fs.mkdirSync(DIR_RECURSOS, { recursive: true })

const uploadRecurso = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, DIR_RECURSOS),
    filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}${EXTENSION[file.mimetype]}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) =>
    EXTENSION[file.mimetype] ? cb(null, true) : cb(new Error('FORMATO')),
})

/* Campo del formulario: "imagen" */
export const subirImagenRecurso = (req, res, next) => {
  uploadRecurso.single('imagen')(req, res, (err) => {
    if (!err) return next()
    if (err.code === 'LIMIT_FILE_SIZE') return rechazar(res, 'La imagen no puede pesar más de 5 MB.')
    if (err.message === 'FORMATO') return rechazar(res, 'La imagen debe ser JPG, PNG o WEBP.')
    console.error('❌ upload recurso:', err)
    return rechazar(res, 'No se pudo recibir la imagen.')
  })
}

/* Ruta pública que se guarda en la BD */
export const urlRecurso = (file) => (file ? `/uploads/recursos/${file.filename}` : null)

/* Borra un archivo de recursos a partir de su URL guardada */
export const borrarPorUrl = (url) => {
  if (typeof url !== 'string' || !url.startsWith('/uploads/recursos/')) return
  fs.unlink(path.join(DIR_RECURSOS, path.basename(url)), () => {})
}
