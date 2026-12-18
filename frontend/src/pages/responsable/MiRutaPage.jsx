import { useCallback, useEffect, useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { getServiciosHoy, iniciarServicio } from '../../services/servicios.service'
import { cerrarSesion } from '../../utils/roles'

const ESTADO_UI = {
  PROGRAMADO:   { texto: 'Programado',   clase: 'bg-blue-100 text-blue-700' },
  EN_CURSO:     { texto: 'En curso',     clase: 'bg-green-100 text-green-700' },
  FINALIZADO:   { texto: 'Finalizado',   clase: 'bg-gray-200 text-gray-700' },
  CANCELADO:    { texto: 'Cancelado',    clase: 'bg-red-100 text-red-700' },
  NO_EJECUTADO: { texto: 'No ejecutado', clase: 'bg-amber-100 text-amber-700' },
}

const hora = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : '—'

const mensajeError = (err, defecto) => err.response?.data?.mensaje || defecto

const obtenerPosicion = () =>
  new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject({ code: 0 })
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true, timeout: 15000, maximumAge: 0,
    })
  })

const errorGps = (e) => {
  if (e?.code === 1)
    return 'Debes permitir la ubicación para iniciar el servicio. Actívala en los ajustes del navegador.'
  if (e?.code === 0)
    return 'Este navegador no permite ubicación. Usa Chrome y una conexión segura (https).'
  return 'No se pudo obtener tu ubicación. Sal a un lugar abierto e inténtalo de nuevo.'
}

export default function MiRutaPage() {
  const { enCurso, refrescar, version } = useOutletContext()
  const [servicios, setServicios] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [modal, setModal] = useState(null) // servicio a iniciar
  const [km, setKm] = useState('')
  const [errorModal, setErrorModal] = useState('')
  const [enviando, setEnviando] = useState(false)

  const cargar = useCallback(async () => {
    try {
      const { data } = await getServiciosHoy()
      setServicios(data.data)
      setError('')
    } catch (err) {
      if (err.response?.status === 401) {
          cerrarSesion()
        return
      }
      setError(mensajeError(err, 'No se pudieron cargar tus servicios.'))
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => { cargar() }, [cargar, version])

  const abrirModal = (servicio) => {
    setModal(servicio)
    setKm('')
    setErrorModal('')
  }
  const cerrarModal = () => { if (!enviando) setModal(null) }

  const confirmarInicio = async () => {
    const kmNum = Number(km)
    if (km === '' || !Number.isInteger(kmNum) || kmNum < 0) {
      setErrorModal('Ingresa el kilometraje inicial (número entero).')
      return
    }
    setEnviando(true)
    setErrorModal('')
    try {
      const pos = await obtenerPosicion().catch((e) => { throw { gps: errorGps(e) } })
      await iniciarServicio(modal.id_servicio, {
        km_inicial: kmNum,
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      })
      setModal(null)
      await refrescar()
    } catch (err) {
      setErrorModal(err.gps || mensajeError(err, 'No se pudo iniciar el servicio.'))
    } finally {
      setEnviando(false)
    }
  }

  const fechaHoy = new Date().toLocaleDateString('es-PE', {
    weekday: 'long', day: 'numeric', month: 'long',
  })

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-800">Mis servicios de hoy</h1>
          <p className="text-sm text-gray-500 capitalize">{fechaHoy}</p>
        </div>
        <button onClick={refrescar} className="text-sm text-green-600 font-medium">
          Actualizar
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {cargando && <p className="text-center text-gray-400 py-10">Cargando…</p>}

      {!cargando && !error && servicios.length === 0 && (
        <div className="bg-white rounded-xl p-8 text-center shadow-sm">
          <p className="text-gray-500">No tienes servicios programados hoy.</p>
        </div>
      )}

      {servicios.map((s) => {
        const ui = ESTADO_UI[s.estado] ?? ESTADO_UI.PROGRAMADO
        const bloqueado = s.estado === 'PROGRAMADO' && !!enCurso
        return (
          <div key={s.id_servicio} className="bg-white rounded-xl shadow-sm p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-gray-800">{s.ruta_codigo} · {s.ruta_nombre}</p>
                <p className="text-sm text-gray-500">Turno {s.turno} · {s.placa}</p>
              </div>
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${ui.clase}`}>
                {ui.texto}
              </span>
            </div>

            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-1">
                Subzonas a recorrer
              </p>
              {s.subzonas.length === 0 ? (
                <p className="text-sm text-gray-400">Sin subzonas asignadas.</p>
              ) : (
                <ol className="text-sm text-gray-700 flex flex-col gap-1">
                  {s.subzonas.map((z) => (
                    <li key={z.id_subzona} className="flex gap-2">
                      <span className="text-green-600 font-semibold">{z.orden}.</span>
                      <span>{z.nombre}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {(s.hora_inicio || s.hora_fin) && (
              <p className="text-sm text-gray-500">
                Inicio {hora(s.hora_inicio)}
                {s.hora_fin && ` · Fin ${hora(s.hora_fin)}`}
                {s.km_inicial != null && ` · Km ${s.km_inicial}${s.km_final != null ? ` → ${s.km_final}` : ''}`}
              </p>
            )}

            {s.estado === 'CANCELADO' && s.motivo_cancelacion && (
              <p className="text-sm text-red-600">Motivo: {s.motivo_cancelacion}</p>
            )}

            {s.estado === 'PROGRAMADO' && (
              <button
                onClick={() => abrirModal(s)}
                disabled={bloqueado}
                className="w-full py-4 rounded-xl text-white font-semibold text-base disabled:opacity-40"
                style={{ backgroundColor: '#22c55e' }}
              >
                {bloqueado ? 'Finaliza el servicio en curso primero' : 'Iniciar servicio'}
              </button>
            )}

            {s.estado === 'EN_CURSO' && (
              <Link
                to={`/mi-ruta/servicio/${s.id_servicio}`}
                className="w-full py-4 rounded-xl text-white font-semibold text-base text-center"
                style={{ backgroundColor: '#22c55e' }}
              >
                Continuar recorrido
              </Link>
            )}
          </div>
        )
      })}

      {modal && (
        <div className="fixed inset-0 z-30 bg-black/50 flex items-end sm:items-center justify-center">
          <div className="bg-white w-full max-w-md rounded-t-2xl sm:rounded-2xl p-5 flex flex-col gap-4">
            <h2 className="text-lg font-bold text-gray-800">Iniciar servicio</h2>
            <p className="text-sm text-gray-500">{modal.ruta_codigo} · {modal.placa}</p>

            <label className="flex flex-col gap-1 text-sm text-gray-600">
              Kilometraje inicial
              <input
                type="number" inputMode="numeric" min="0" value={km}
                onChange={(e) => setKm(e.target.value)}
                className="border border-gray-200 rounded-lg px-4 py-3 text-base outline-none focus:ring-2 focus:ring-green-400"
              />
            </label>

            <p className="text-xs text-gray-400">
              Al iniciar, el navegador pedirá permiso de ubicación. Mantén la pantalla
              encendida durante el servicio.
            </p>

            {errorModal && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-sm text-red-600">
                {errorModal}
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={cerrarModal} disabled={enviando}
                className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-medium"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarInicio} disabled={enviando}
                className="flex-1 py-3 rounded-xl text-white font-semibold disabled:opacity-60"
                style={{ backgroundColor: '#22c55e' }}
              >
                {enviando ? 'Enviando…' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}