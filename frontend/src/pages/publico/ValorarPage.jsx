import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Star, MapPin, CircleCheck, TriangleAlert, LocateFixed } from 'lucide-react'
import { getQrPublico, enviarValoracionPublica } from '../../services/publico.service'

const ETIQUETAS = { 1: 'Muy malo', 2: 'Malo', 3: 'Regular', 4: 'Bueno', 5: 'Excelente' }

/* Identificador anónimo del dispositivo (el backend guarda solo su hash) */
function obtenerHuella() {
  const clave = 'siger_huella'
  let h = localStorage.getItem(clave)
  if (!h) {
    h = crypto?.randomUUID?.() ?? `h-${Date.now()}-${Math.random().toString(36).slice(2)}`
    localStorage.setItem(clave, h)
  }
  return h
}

/* Devuelve { lat, lng } o null si no hay permiso, error o tiempo agotado */
const obtenerUbicacion = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    )
  })

export default function ValorarPage() {
  const { codigo } = useParams()
  const [info, setInfo] = useState(null)
  const [cargando, setCargando] = useState(true)
  const [errorQr, setErrorQr] = useState('')

  const [puntuacion, setPuntuacion] = useState(0)
  const [hover, setHover] = useState(0)
  const [comentario, setComentario] = useState('')
  const [usarUbicacion, setUsarUbicacion] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [errorEnvio, setErrorEnvio] = useState('')
  const [resultado, setResultado] = useState(null)

  useEffect(() => {
    let activo = true
    getQrPublico(codigo)
      .then((res) => activo && setInfo(res.data?.data))
      .catch((e) =>
        activo && setErrorQr(e.response?.data?.mensaje ?? 'No pudimos validar este código QR.')
      )
      .finally(() => activo && setCargando(false))
    return () => { activo = false }
  }, [codigo])

  const enviar = async (e) => {
    e.preventDefault()
    if (!puntuacion) {
      setErrorEnvio('Elige una puntuación de 1 a 5 estrellas.')
      return
    }
    setEnviando(true)
    setErrorEnvio('')
    try {
      const ubi = usarUbicacion ? await obtenerUbicacion() : null
      const res = await enviarValoracionPublica({
        codigo_qr: codigo,
        puntuacion,
        comentario: comentario.trim(),
        huella: obtenerHuella(),
        lat: ubi?.lat ?? null,
        lng: ubi?.lng ?? null,
      })
      setResultado(res.data?.data)
    } catch (err) {
      setErrorEnvio(err.response?.data?.mensaje ?? 'No pudimos enviar tu valoración. Intenta de nuevo.')
    } finally {
      setEnviando(false)
    }
  }

  const activa = hover || puntuacion

  return (
    <div className="max-w-md mx-auto px-4 py-6 space-y-5">
      {cargando && <p className="text-center text-slate-400 py-16">Validando código…</p>}

      {!cargando && errorQr && (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
          <TriangleAlert size={32} className="mx-auto text-amber-500" />
          <p className="mt-3 font-bold text-slate-700">{errorQr}</p>
          <Link to="/" className="inline-block mt-4 text-sm font-semibold text-emerald-700">
            Ir al inicio
          </Link>
        </div>
      )}

      {!cargando && info && resultado && (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
          <CircleCheck size={40} className="mx-auto text-emerald-600" />
          <h1 className="mt-3 text-xl font-extrabold text-slate-800">{resultado.mensaje}</h1>
          <p className="mt-2 text-sm text-slate-500">
            {resultado.verificada
              ? 'Tu valoración fue verificada por cercanía al punto.'
              : 'Tu valoración se registró sin verificación de ubicación.'}
          </p>
          <Link to="/mapa" className="inline-block mt-5 text-sm font-semibold text-emerald-700">
            Ver el mapa del día
          </Link>
        </div>
      )}

      {!cargando && info && !resultado && (
        <form onSubmit={enviar} className="space-y-5">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-800">Valora el servicio de recojo</h1>
            <p className="text-sm text-slate-500">
              Cuéntanos cómo fue el servicio de limpieza en tu zona.
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex gap-3">
            <MapPin size={20} className="text-emerald-600 shrink-0 mt-0.5" />
            <div className="text-sm">
              <p className="font-bold text-slate-800">
                Punto {info.tacho.codigo}
              </p>
              {info.tacho.referencia && <p className="text-slate-500">{info.tacho.referencia}</p>}
              <p className="text-slate-500">
                Subzona {info.subzona.codigo}{info.subzona.nombre ? ` · ${info.subzona.nombre}` : ''}
              </p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm text-center">
            <div className="flex justify-center gap-1" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`${n} de 5: ${ETIQUETAS[n]}`}
                  onMouseEnter={() => setHover(n)}
                  onClick={() => setPuntuacion(n)}
                  className="p-1"
                >
                  <Star
                    size={40}
                    className={n <= activa ? 'text-amber-400' : 'text-slate-300'}
                    fill={n <= activa ? 'currentColor' : 'none'}
                  />
                </button>
              ))}
            </div>
            <p className="mt-2 h-5 text-sm font-semibold text-slate-600">
              {activa ? ETIQUETAS[activa] : 'Toca una estrella'}
            </p>
          </div>

          <div>
            <label htmlFor="comentario" className="text-sm font-semibold text-slate-700">
              Comentario <span className="font-normal text-slate-400">(opcional)</span>
            </label>
            <textarea
              id="comentario"
              value={comentario}
              onChange={(e) => setComentario(e.target.value.slice(0, 500))}
              rows={3}
              placeholder="¿Qué podemos mejorar?"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <p className="text-right text-xs text-slate-400">{comentario.length}/500</p>
          </div>

          <label className="flex items-start gap-3 bg-slate-50 border border-slate-200 rounded-xl p-3 text-sm text-slate-600 cursor-pointer">
            <input
              type="checkbox"
              checked={usarUbicacion}
              onChange={(e) => setUsarUbicacion(e.target.checked)}
              className="mt-1"
            />
            <span>
              <span className="font-semibold text-slate-700 inline-flex items-center gap-1">
                <LocateFixed size={14} /> Verificar que estoy cerca del punto
              </span>
              <br />
              Es opcional. Usamos tu ubicación solo para comprobar la cercanía y no se muestra en ningún mapa.
            </span>
          </label>

          {errorEnvio && (
            <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
              {errorEnvio}
            </div>
          )}

          <button
            type="submit"
            disabled={enviando}
            className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold py-3 rounded-xl"
          >
            {enviando ? 'Enviando…' : 'Enviar valoración'}
          </button>
        </form>
      )}
    </div>
  )
}