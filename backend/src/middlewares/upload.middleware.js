import multer from 'multer'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { subirImagen, borrarImagenPorUrl } from '../services/cloudinary.service.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

/* Carpeta local: solo sirve archivos antiguos (compatibilidad). Ya no se escribe en ella. */
export const UPLOADS_DIR = path.resolve(__dirname, '../../uploads')
const DIR_RECURSOS = path.join(UPLOADS_DIR, 'recursos')

const TIPOS_PERMITIDOS = new Set(['image/jpeg', 'image/png', 'image/webp'])

const crearUpload = () =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) =>
      TIPOS_PERMITIDOS.has(file.mimetype) ? cb(null, true) : cb(new Error('FORMATO')),
  })

const uploadFoto = crearUpload()
const uploadRecurso = crearUpload()

const rechazar = (res, mensaje, status = 400) =>
  res.status(status).json({ ok: false, mensaje, message: mensaje })

/* Recibe el archivo en memoria, lo sube a Cloudinary y deja la URL en req.file.url */
const recibirYSubir = ({ uploader, campo, carpeta, sustantivo }) => (req, res, next) => {
  uploader.single(campo)(req, res, async (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return rechazar(res, `${sustantivo} no puede pesar más de 5 MB.`)
      if (err.message === 'FORMATO') return rechazar(res, `${sustantivo} debe ser JPG, PNG o WEBP.`)
      console.error('❌ upload:', err)
      return rechazar(res, `No se pudo recibir ${sustantivo.toLowerCase()}.`)
    }
    if (!req.file) return next()
    try {
      req.file.url = await subirImagen(req.file.buffer, carpeta)
      req.file.buffer = undefined
      return next()
    } catch (e) {
      console.error('❌ cloudinary subir:', e.message)
      return rechazar(res, 'No se pudo guardar la imagen. Intenta de nuevo.', 502)
    }
  })
}

/* Campo del formulario: "foto". Deja la URL en req.file.url y los textos en req.body */
export const subirFotoIncidencia = recibirYSubir({
  uploader: uploadFoto, campo: 'foto', carpeta: 'incidencias', sustantivo: 'La foto',
})

/* Campo del formulario: "imagen" */
export const subirImagenRecurso = recibirYSubir({
  uploader: uploadRecurso, campo: 'imagen', carpeta: 'recursos', sustantivo: 'La imagen',
})

/* Si la operación falla, borra la imagen que ya se subió a Cloudinary */
export const borrarArchivo = (file) => {
  if (file?.url) borrarImagenPorUrl(file.url)
}

/* URL pública que se guarda en la BD */
export const urlRecurso = (file) => file?.url ?? null

/* Borra por URL: Cloudinary si es nuestra; archivo local solo para recursos antiguos */
export const borrarPorUrl = (url) => {
  if (typeof url !== 'string') return
  if (url.startsWith('/uploads/recursos/')) {
    fs.unlink(path.join(DIR_RECURSOS, path.basename(url)), () => {})
    return
  }
  borrarImagenPorUrl(url)
}
