import { useEffect, useRef, useState } from 'react'
import { enviarUbicacion } from '../services/servicios.service'

const INTERVALO = Number(import.meta.env.VITE_INTERVALO_GPS_MS) || 15000
const POSICION_VIEJA_MS = 60000

/* estado: inactivo | buscando | ok | error | sin_permiso */
export default function useRastreoGPS(idServicio, onDetenido) {
  const [estado, setEstado] = useState('inactivo')
  const ultima = useRef(null)
  const alDetener = useRef(onDetenido)

  useEffect(() => {
    alDetener.current = onDetenido
  })

  useEffect(() => {
    if (!idServicio) {
      setEstado('inactivo')
      return
    }
    if (!navigator.geolocation) {
      setEstado('sin_permiso')
      return
    }

    let vivo = true
    let wake = null
    setEstado('buscando')

    const pedirWake = async () => {
      try {
        if ('wakeLock' in navigator) wake = await navigator.wakeLock.request('screen')
      } catch { /* no es crítico */ }
    }
    pedirWake()
    const alVolver = () => {
      if (document.visibilityState === 'visible') pedirWake()
    }
    document.addEventListener('visibilitychange', alVolver)

    const watchId = navigator.geolocation.watchPosition(
      (p) => { ultima.current = p },
      (e) => { if (vivo) setEstado(e.code === 1 ? 'sin_permiso' : 'error') },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 }
    )

    const enviar = async () => {
      const p = ultima.current
      if (!p) return
      if (Date.now() - p.timestamp > POSICION_VIEJA_MS) {
        if (vivo) setEstado('error')
        return
      }
      try {
        const vel = p.coords.speed != null ? p.coords.speed * 3.6 : undefined
        await enviarUbicacion(idServicio, {
          lat: p.coords.latitude,
          lng: p.coords.longitude,
          velocidad_kmh: vel,
        })
        if (vivo) setEstado('ok')
      } catch (err) {
        if (err.response?.status === 409) {
          alDetener.current?.()
          return
        }
        if (vivo) setEstado('error')
      }
    }

    const primero = setTimeout(enviar, 3000)
    const timer = setInterval(enviar, INTERVALO)

    return () => {
      vivo = false
      clearTimeout(primero)
      clearInterval(timer)
      navigator.geolocation.clearWatch(watchId)
      document.removeEventListener('visibilitychange', alVolver)
      wake?.release().catch(() => {})
      ultima.current = null
    }
  }, [idServicio])

  return estado
}