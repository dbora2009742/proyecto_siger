
import axios from 'axios'

// URL base del backend
const BASE = (import.meta.env.VITE_API_URL ?? 'http://localhost:3001')
  .replace(/\/api\/?$/, '') + '/api'

// Instancia independiente para el portal público
const http = axios.create({
  baseURL: BASE
})

// Consultar los servicios del día sin autenticación
export const getServiciosHoyPublico = () =>
  http.get('/publico/servicios-hoy')

export const getCamionesPublico = () => http.get('/publico/camiones')

export const getQrPublico = (codigo) => http.get(`/publico/qr/${encodeURIComponent(codigo)}`)

export const enviarValoracionPublica = (payload) => http.post('/publico/valoraciones', payload)

export const getAulaPublico = (params = {}) => http.get('/publico/aula', { params })

export const registrarVistaAula = (id) => http.post(`/publico/aula/${id}/vista`)


