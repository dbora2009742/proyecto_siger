import crypto from 'node:crypto'
import { VALORACION } from '../config/valoracion.js'

const hash = (valor) =>
  crypto.createHash('sha256').update(`${VALORACION.sal}|${valor}`).digest('hex')

// IP real del cliente (detrás de Render/Railway llega en x-forwarded-for)
export const ipDe = (req) =>
  (req.headers['x-forwarded-for'] ?? '').split(',')[0].trim() || req.socket.remoteAddress || ''

export const hashIp = (req) => hash(ipDe(req))

// La huella la genera el navegador (un ID aleatorio guardado en su localStorage)
export const hashHuella = (huella) => hash(String(huella ?? '').slice(0, 100))