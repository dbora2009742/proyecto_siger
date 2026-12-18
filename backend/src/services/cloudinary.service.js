import { v2 as cloudinary } from 'cloudinary'
import crypto from 'node:crypto'

let configurado = false
const configurar = () => {
  if (configurado) return
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  })
  configurado = true
}

/* Sube un buffer a siger/<carpeta> y devuelve la URL https */
export const subirImagen = (buffer, carpeta) => {
  configurar()
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: `siger/${carpeta}`, public_id: crypto.randomUUID(), resource_type: 'image' },
      (err, result) => {
        if (err) return reject(new Error(err.message || 'Error al subir a Cloudinary'))
        resolve(result.secure_url)
      },
    )
    stream.end(buffer)
  })
}

/* Obtiene "siger/recursos/uuid" desde una URL de Cloudinary; null si no es nuestra */
const publicIdDesdeUrl = (url) => {
  if (typeof url !== 'string' || !url.startsWith('https://res.cloudinary.com/')) return null
  const m = url.match(/\/upload\/(?:v\d+\/)?(siger\/.+)\.[a-z0-9]+$/i)
  return m ? m[1] : null
}

/* Borra una imagen por su URL. Nunca lanza error: solo lo registra */
export const borrarImagenPorUrl = async (url) => {
  const id = publicIdDesdeUrl(url)
  if (!id) return
  try {
    configurar()
    await cloudinary.uploader.destroy(id, { resource_type: 'image' })
  } catch (e) {
    console.error('❌ cloudinary borrar:', e.message)
  }
}