import { useCallback, useEffect, useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  getServiciosHoy, getIncidencias, crearIncidencia, urlFoto,
} from '../../services/servicios.service'
import { cerrarSesion } from '../../utils/roles'
const TIPOS = [
  { valor: 'VIA_BLOQUEADA',  texto: 'Vía bloqueada',  icono: '🚧' },
  { valor: 'FALLA_MECANICA', texto: 'Falla mecánica', icono: '🔧' },
  { valor: 'TACHO_DAÑADO',   texto: 'Tacho dañado',   icono: '🗑️' },
  { valor: 'ACCIDENTE',      texto: 'Accidente',      icono: '💥' },
  { valor: 'OTRO',           texto: 'Otro',           icono: '📝' },
]
const textoTipo = (v) => TIPOS.find((t) => t.valor === v)?.texto ?? v
const iconoTipo = (v) => TIPOS.find((t) => t.valor === v)?.icono ?? '⚠️'

const ESTADO_UI = {
  ABIERTA:     'bg-red-100 text-red-700',
  EN_ATENCION: 'bg-amber-100 text-amber-700',
  RESUELTA:    'bg-green-100 text-green-700',
  CERRADA:     'bg-gray-200 text-gray-700',
}

const mensajeError = (err, defecto) => err.response?.data?.mensaje || defecto
const horaCorta = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : ''

const claseInput =
  'border border-gray-200 rounded-lg px-3 py-3 text-base outline-none focus:ring-2 focus:ring-amber-400'

/* Reduce la foto a 1280 px y la guarda como JPEG para subirla rápido */
const comprimir = async (file, max = 1280, calidad = 0.8) => {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const escala = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bmp.width * escala)
    canvas.height = Math.round(bmp.height * escala)
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', calidad))
    return blob ? new File([blob], 'incidencia.jpg', { type: 'image/jpeg' }) : file
  } catch {
    return file
  }
}

/* Devuelve la posición o null si no se obtiene a tiempo */
const posicionOpcional = () =>
  new Promise((resolve) => {
    if (!navigator.geolocation) return resolve(null)
    navigator.geolocation.getCurrentPosition(
      (p) => resolve(p),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 30000 }
    )
  })

export default function IncidenciasPage() {
  const { enCurso, version } = useOutletContext()
  const [lista, setLista] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  const [abierto, setAbierto] = useState(false)
  const [tipo, setTipo] = useState('VIA_BLOQUEADA')
  const [descripcion, setDescripcion] = useState('')
  const [foto, setFoto] = useState(null)
  const [vista, setVista] = useState(null)
  const [errorModal, setErrorModal] = useState('')
  const [enviando, setEnviando] = useState(false)
  const inputFoto = useRef(null)

  const cargar = useCallback(async () => {
    try {
      const { data } = await getServiciosHoy()
      const resultados = await Promise.all(
        data.data.map((s) =>
          getIncidencias(s.id_servicio)
            .then((r) => {
              const d = r.data.data
              const arr = Array.isArray(d) ? d : []
              return arr.map((i) => ({ ...i, ruta_codigo: s.ruta_codigo, turno: s.turno }))
            })
            .catch(() => [])
        )
      )
      setLista(
        resultados.flat().sort((a, b) => new Date(b.reportado_en ?? 0) - new Date(a.reportado_en ?? 0))
      )
      setError('')
    } catch (err) {
      if (err.response?.status === 401) {
          cerrarSesion()
        return
      }
      setError(mensajeError(err, 'No se pudieron cargar las incidencias.'))
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => { cargar() }, [cargar, version])

  /* Libera la vista previa al cambiar o cerrar */
  useEffect(() => () => { if (vista) URL.revokeObjectURL(vista) }, [vista])

  const limpiarFoto = () => {
    setFoto(null)
    setVista(null)
    if (inputFoto.current) inputFoto.current.value = ''
  }

  const abrir = () => {
    setTipo('VIA_BLOQUEADA')
    setDescripcion('')
    limpiarFoto()
    setErrorModal('')
    setAviso('')
    setAbierto(true)
  }

  const cerrar = () => { if (!enviando) setAbierto(false) }

  const elegirFoto = async (e) => {
    const archivo = e.target.files?.[0]
    if (!archivo) return
    const reducida = await comprimir(archivo)
    setFoto(reducida)
    setVista(URL.createObjectURL(reducida))
  }

  const confirmar = async () => {
    if (descripcion.trim().length < 5) {
      setErrorModal('Describe lo ocurrido (mínimo 5 caracteres).')
      return
    }
    setEnviando(true)
    setErrorModal('')
    try {
      const pos = await posicionOpcional()
      const fd = new FormData()
      fd.append('tipo_incidencia', tipo)
      fd.append('descripcion', descripcion.trim())
      if (pos) {
        fd.append('lat', pos.coords.latitude)
        fd.append('lng', pos.coords.longitude)
      }
      if (foto) fd.append('foto', foto)

      await crearIncidencia(enCurso.id_servicio, fd)
      setAbierto(false)
      setAviso('✅ Incidencia reportada.')
      await cargar()
    } catch (err) {
      console.error('INCIDENCIA error:', err.response?.status, err.response?.data ?? err)
      setErrorModal(mensajeError(err, 'No se pudo reportar la incidencia.'))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800">Incidencias de hoy</h1>
          <p className="text-sm text-gray-500">Reportes de tus servicios</p>
        </div>
        <button onClick={cargar} className="text-sm text-green-600 font-medium">Actualizar</button>
      </div>

      <div className="flex flex-col gap-1">
        <button
          onClick={abrir}
          disabled={!enCurso}
          className="w-full py-4 rounded-xl text-white font-semibold text-base disabled:opacity-35"
          style={{ backgroundColor: '#f59e0b' }}
        >
          + Reportar incidencia
        </button>
        {!enCurso && (
          <p className="text-xs text-center text-gray-500">
            Inicia un servicio para poder reportar incidencias.
          </p>
        )}
      </div>

      {aviso && (
        <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-3 text-sm text-green-700">{aviso}</div>
      )}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">{error}</div>
      )}
      {cargando && <p className="text-center text-gray-400 py-10">Cargando…</p>}

      {!cargando && !error && lista.length === 0 && (
        <div className="bg-white rounded-xl p-8 text-center shadow-sm">
          <p className="text-gray-500">No hay incidencias reportadas hoy.</p>
        </div>
      )}

      {lista.map((i) => (
        <div key={i.id_incidencia} className="bg-white rounded-xl shadow-sm p-4 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <p className="font-semibold text-gray-800">
              {iconoTipo(i.tipo_incidencia)} {textoTipo(i.tipo_incidencia)}
            </p>
            <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ESTADO_UI[i.estado] ?? 'bg-gray-100 text-gray-600'}`}>
              {i.estado}
            </span>
          </div>
          <p className="text-sm text-gray-600">{i.descripcion}</p>

          {i.foto_url && (
            <a href={urlFoto(i.foto_url)} target="_blank" rel="noreferrer">
              <img
                src={urlFoto(i.foto_url)} alt="Evidencia"
                className="w-full max-h-48 object-cover rounded-lg border border-gray-100"
              />
            </a>
          )}

          <div className="flex items-center justify-between text-xs text-gray-400">
            <span>
              {i.ruta_codigo} · Turno {i.turno}
              {i.reportado_en && ` · ${horaCorta(i.reportado_en)}`}
            </span>
            {i.lat != null && i.lng != null && (
              <a
                href={`https://www.google.com/maps?q=${i.lat},${i.lng}`}
                target="_blank" rel="noreferrer"
                className="text-green-600 font-medium"
              >
                📍 Ver en el mapa
              </a>
            )}
          </div>

          {i.accion_tomada && (
            <p className="text-xs text-green-700">Acción: {i.accion_tomada}</p>
          )}
        </div>
      ))}

      {abierto && enCurso && (
        <div className="fixed inset-0 z-30 bg-black/50 flex items-end sm:items-center justify-center">
          <div className="bg-white w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl p-5 flex flex-col gap-4">
            <div>
              <h2 className="text-lg font-bold text-gray-800">Reportar incidencia</h2>
              <p className="text-sm text-gray-500">{enCurso.ruta_codigo} · {enCurso.placa}</p>
            </div>

            <div>
              <p className="text-sm text-gray-600 mb-2">Tipo</p>
              <div className="grid grid-cols-2 gap-2">
                {TIPOS.map((t) => (
                  <button
                    key={t.valor} type="button" onClick={() => setTipo(t.valor)}
                    className={`py-3 rounded-xl border text-sm font-medium ${
                      tipo === t.valor
                        ? 'bg-amber-50 border-amber-400 text-amber-700 border-2'
                        : 'bg-white border-gray-200 text-gray-600'
                    }`}
                  >
                    {t.icono} {t.texto}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex flex-col gap-1 text-sm text-gray-600">
              Descripción
              <textarea
                rows={3} value={descripcion} maxLength={500}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Describe lo ocurrido (mínimo 5 caracteres)"
                className={claseInput}
              />
            </label>

            <div>
              <p className="text-sm text-gray-600 mb-2">Foto de evidencia (opcional)</p>
              <input
                ref={inputFoto} type="file" accept="image/*" capture="environment"
                onChange={elegirFoto} className="hidden"
              />
              {vista ? (
                <div className="flex flex-col gap-2">
                  <img src={vista} alt="Vista previa" className="w-full max-h-52 object-cover rounded-xl" />
                  <button type="button" onClick={limpiarFoto} className="text-sm text-red-600 font-medium">
                    Quitar foto
                  </button>
                </div>
              ) : (
                <button
                  type="button" onClick={() => inputFoto.current?.click()}
                  className="w-full py-6 rounded-xl border-2 border-dashed border-gray-300 bg-gray-50 text-gray-500 flex flex-col items-center gap-1"
                >
                  <span className="text-2xl">📷</span>
                  <span className="text-sm">Tomar foto</span>
                </button>
              )}
            </div>

            <p className="text-xs text-green-700 bg-green-50 rounded-lg px-3 py-2">
              📍 Tu ubicación actual se enviará automáticamente.
            </p>

            {errorModal && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-sm text-red-600">
                {errorModal}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={cerrar} disabled={enviando}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-medium"
              >
                Cancelar
              </button>
              <button
                onClick={confirmar} disabled={enviando}
                className="flex-1 py-3 rounded-xl text-white font-semibold disabled:opacity-60"
                style={{ backgroundColor: '#f59e0b' }}
              >
                {enviando ? 'Enviando…' : 'Reportar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}