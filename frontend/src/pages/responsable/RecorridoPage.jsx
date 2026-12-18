import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import {
  getServiciosHoy, getSubzonasServicio, cerrarSubzona, omitirSubzona,
  getIncidencias, finalizarServicio,
} from '../../services/servicios.service'
import MapaServicio from '../../components/map/MapaServicio'
import { cerrarSesion } from '../../utils/roles'


/* ---------- utilidades ---------- */
const esEstadoCierre = (v) => v === 'CERRADA' || v === 'OMITIDA'
const estadoCierre = (z) => {
  const directo = [
    z.cierre_estado, z.cierre?.estado, z.estado_cierre,
    z.cierre_subzona?.estado, z.estado,
  ].find(esEstadoCierre)
  if (directo) return directo
  return Object.values(z).find(esEstadoCierre) ?? null
}
const codigoTacho = (t) => t.codigo ?? t.codigo_visible ?? `#${t.id_tacho}`
const mensajeError = (err, defecto) => err.response?.data?.mensaje || defecto
const horaCorta = (iso) =>
  iso ? new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : ''

const ESTADOS_FISICOS = [
  { valor: 'DETERIORADO', texto: 'Deteriorado' },
  { valor: 'DAÑADO',      texto: 'Dañado' },
  { valor: 'ROBADO',      texto: 'Robado' },
]

const CIERRE_UI = {
  CERRADA:   { texto: 'Cerrada',   clase: 'bg-green-100 text-green-700' },
  OMITIDA:   { texto: 'Omitida',   clase: 'bg-amber-100 text-amber-700' },
  PENDIENTE: { texto: 'Pendiente', clase: 'bg-blue-100 text-blue-700' },
}

const TIPOS_INCIDENCIA = {
  FALLA_MECANICA: 'Falla mecánica',
  VIA_BLOQUEADA:  'Vía bloqueada',
  TACHO_DAÑADO:   'Tacho dañado',
  ACCIDENTE:      'Accidente',
  OTRO:           'Otro',
}

const ESTADO_INCIDENCIA_UI = {
  ABIERTA:     'bg-red-100 text-red-700',
  EN_ATENCION: 'bg-amber-100 text-amber-700',
  RESUELTA:    'bg-green-100 text-green-700',
  CERRADA:     'bg-gray-200 text-gray-700',
}

/* ---------- modal reutilizable ---------- */
function Modal({ titulo, error, enviando, color, textoConfirmar = 'Confirmar',
  deshabilitar = false, onCancelar, onConfirmar, children }) {
  return (
    <div className="fixed inset-0 z-30 bg-black/50 flex items-end sm:items-center justify-center">
      <div className="bg-white w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl p-5 flex flex-col gap-4">
        <h2 className="text-lg font-bold text-gray-800">{titulo}</h2>
        {children}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-sm text-red-600">
            {error}
          </div>
        )}
        <div className="flex gap-3">
          <button
            onClick={onCancelar} disabled={enviando}
            className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-medium"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirmar} disabled={enviando || deshabilitar}
            className="flex-1 py-3 rounded-xl text-white font-semibold disabled:opacity-60"
            style={{ backgroundColor: color }}
          >
            {enviando ? 'Enviando…' : textoConfirmar}
          </button>
        </div>
      </div>
    </div>
  )
}

const claseInput =
  'border border-gray-200 rounded-lg px-3 py-3 text-base outline-none focus:ring-2 focus:ring-green-400'

export default function RecorridoPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { refrescar, version } = useOutletContext()

  const [servicio, setServicio] = useState(null)
  const [subzonas, setSubzonas] = useState([])
  const [incidencias, setIncidencias] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')

  /* modal activo: 'cerrar' | 'omitir' | 'finalizar' */
  const [modal, setModal] = useState(null)
  const [zonaSel, setZonaSel] = useState(null)
  const [errorModal, setErrorModal] = useState('')
  const [enviando, setEnviando] = useState(false)

  /* cerrar / omitir */
  const [novedades, setNovedades] = useState({})
  const [observacion, setObservacion] = useState('')
  const [motivo, setMotivo] = useState('')
  /* finalizar */
  const [kmFinal, setKmFinal] = useState('')
  const [galones, setGalones] = useState('')
  const [verMapa, setVerMapa] = useState(true)

  const cargar = useCallback(async () => {
    try {
      const [rHoy, rSub, rInc] = await Promise.all([
        getServiciosHoy(),
        getSubzonasServicio(id),
        getIncidencias(id).catch(() => null),
      ])
      setServicio(rHoy.data.data.find((s) => String(s.id_servicio) === String(id)) ?? null)
      const d = rSub.data.data
      setSubzonas(Array.isArray(d) ? d : d?.subzonas ?? [])
      const di = rInc?.data?.data
      setIncidencias(Array.isArray(di) ? di : [])
      setError('')
    } catch (err) {
      if (err.response?.status === 401) {
          cerrarSesion()
        return
      }
      setError(mensajeError(err, 'No se pudo cargar el recorrido.'))
    } finally {
      setCargando(false)
    }
  }, [id])

  useEffect(() => { cargar() }, [cargar, version])

  const enCurso = servicio?.estado === 'EN_CURSO'
  const pendientes = subzonas.filter((z) => !estadoCierre(z)).length

  const cerrarModal = () => { if (!enviando) setModal(null) }
  const abrir = (tipo, zona = null) => {
    setModal(tipo)
    setZonaSel(zona)
    setErrorModal('')
    setAviso('')
    setNovedades({})
    setObservacion('')
    setMotivo('')
    setKmFinal('')
    setGalones('')
  }

  /* ---------- novedades de tachos ---------- */
  const ponerNovedad = (idTacho) =>
    setNovedades((p) => ({ ...p, [idTacho]: { estado_fisico: 'DETERIORADO', vaciado: false, motivo: '' } }))
  const quitarNovedad = (idTacho) =>
    setNovedades((p) => { const n = { ...p }; delete n[idTacho]; return n })
  const cambiarNovedad = (idTacho, campos) =>
    setNovedades((p) => {
      const nueva = { ...p[idTacho], ...campos }
      if (nueva.estado_fisico === 'ROBADO') nueva.vaciado = false
      return { ...p, [idTacho]: nueva }
    })

  /* ---------- acciones ---------- */
  const ejecutar = async (accion, mensajeOk, defectoError) => {
    setEnviando(true)
    setErrorModal('')
    try {
      await accion()
      setModal(null)
      setAviso(mensajeOk)
      await cargar()
    } catch (err) {
      console.error('ERROR:', err.response?.status, err.response?.data ?? err)
      setErrorModal(mensajeError(err, defectoError))
    } finally {
      setEnviando(false)
    }
  }

  const confirmarCierre = () => {
    const tachos = []
    for (const t of zonaSel.tachos) {
      const n = novedades[t.id_tacho]
      if (!n) continue
      const motivoTacho = n.motivo.trim()
      if (n.estado_fisico !== 'ROBADO' && !n.vaciado && motivoTacho.length < 3) {
        setErrorModal(`Explica por qué no se vació el tacho ${codigoTacho(t)}.`)
        return
      }
      tachos.push({
        id_tacho: t.id_tacho,
        vaciado: n.vaciado,
        estado_fisico: n.estado_fisico,
        motivo: n.estado_fisico === 'ROBADO' ? (motivoTacho || 'Tacho robado') : motivoTacho,
      })
    }
    ejecutar(
      () => cerrarSubzona(id, zonaSel.id_subzona, { tachos, observacion: observacion.trim() || undefined }),
      `✅ ${zonaSel.codigo} cerrada correctamente.`,
      'No se pudo cerrar la subzona.'
    )
  }

  const confirmarOmision = () => {
    if (motivo.trim().length < 5) {
      setErrorModal('Explica el motivo (mínimo 5 caracteres).')
      return
    }
    ejecutar(
      () => omitirSubzona(id, zonaSel.id_subzona, motivo.trim()),
      `✅ ${zonaSel.codigo} omitida correctamente.`,
      'No se pudo omitir la subzona.'
    )
  }

  const confirmarFin = async () => {
    const kmNum = Number(kmFinal)
    const galNum = Number(galones)
    if (kmFinal === '' || !Number.isInteger(kmNum) || kmNum < 0) {
      setErrorModal('Ingresa el kilometraje final (número entero).')
      return
    }
    if (galones === '' || !Number.isFinite(galNum) || galNum < 0) {
      setErrorModal('Ingresa los galones de combustible (0 o más).')
      return
    }
    setEnviando(true)
    setErrorModal('')
    try {
      await finalizarServicio(id, { km_final: kmNum, galones_combustible: galNum })
      setModal(null)
      await refrescar()
      navigate('/mi-ruta')
    } catch (err) {
      console.error('FINALIZAR error:', err.response?.status, err.response?.data ?? err)
      setErrorModal(mensajeError(err, 'No se pudo finalizar el servicio.'))
      setEnviando(false)
    }
  }

  /* ---------- render ---------- */
  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link to="/mi-ruta" className="text-sm text-green-600 font-medium">← Mis servicios</Link>
        <h1 className="text-xl font-bold text-gray-800 mt-1">
          {servicio ? `${servicio.ruta_codigo} · ${servicio.ruta_nombre}` : 'Recorrido'}
        </h1>
        {servicio && (
          <p className="text-sm text-gray-500">Turno {servicio.turno} · {servicio.placa}</p>
        )}
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">{error}</div>
      )}
      {aviso && (
        <div className="bg-green-50 border border-green-200 rounded-xl px-4 py-3 text-sm text-green-700">{aviso}</div>
      )}
      {cargando && <p className="text-center text-gray-400 py-10">Cargando…</p>}

      {!cargando && !error && servicio && !enCurso && (
        <div className="bg-white rounded-xl shadow-sm px-4 py-3 text-sm text-gray-600">
          Este servicio está <strong>{servicio.estado}</strong>. Solo puedes registrar subzonas mientras esté en curso.
        </div>
      )}

      {!cargando && !error && enCurso && (
        <div className="bg-white rounded-xl shadow-sm px-4 py-3 text-sm text-gray-700">
          {pendientes === 0
            ? '✅ Todas las subzonas están registradas. Ya puedes finalizar el servicio.'
            : `Te faltan ${pendientes} ${pendientes === 1 ? 'subzona' : 'subzonas'} por cerrar u omitir.`}
        </div>
      )}

            {/* ----- mapa ----- */}
      {!cargando && !error && servicio && (
        <section className="flex flex-col gap-2">
          <button
            onClick={() => setVerMapa((v) => !v)}
            className="text-sm text-green-600 font-medium self-start"
          >
            {verMapa ? '🗺️ Ocultar mapa' : '🗺️ Ver mapa del recorrido'}
          </button>
          {verMapa && <MapaServicio idServicio={id} altura={320} />}
        </section>
      )}

      {/* ----- subzonas ----- */}
      {subzonas.map((z) => {
        const estado = estadoCierre(z)
        const ui = CIERRE_UI[estado ?? 'PENDIENTE']
        return (
          <div key={z.id_subzona} className="bg-white rounded-xl shadow-sm p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-gray-800">{z.codigo}{z.nombre ? ` · ${z.nombre}` : ''}</p>
                <p className="text-sm text-gray-500">
                  {z.tachos.length} {z.tachos.length === 1 ? 'tacho' : 'tachos'}
                </p>
                {estado === 'OMITIDA' && z.motivo_omision && (
                  <p className="text-xs text-amber-700 mt-1">Motivo: {z.motivo_omision}</p>
                )}
              </div>
              <span className={`text-xs font-semibold px-2.5 py-1 rounded-full whitespace-nowrap ${ui.clase}`}>
                {ui.texto}
              </span>
            </div>

            {!estado && enCurso && (
              <div className="flex gap-3">
                <button
                  onClick={() => abrir('omitir', z)}
                  className="flex-1 py-3 rounded-xl border border-gray-200 text-gray-600 font-medium"
                >
                  Omitir
                </button>
                <button
                  onClick={() => abrir('cerrar', z)}
                  className="flex-1 py-3 rounded-xl text-white font-semibold"
                  style={{ backgroundColor: '#22c55e' }}
                >
                  Revisar y cerrar
                </button>
              </div>
            )}
          </div>
        )
      })}

      {/* ----- incidencias ----- */}
      {!cargando && !error && (
        <section className="bg-white rounded-xl shadow-sm p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-gray-800">Incidencias</h2>
            {enCurso && (
              <Link to="/mi-ruta/incidencias" className="text-sm text-amber-600 font-semibold">
                + Reportar
              </Link>
            )}
          </div>
          {incidencias.length === 0 ? (
            <p className="text-sm text-gray-400">Sin incidencias reportadas.</p>
          ) : (
            incidencias.map((i) => (
              <div key={i.id_incidencia} className="border border-gray-100 rounded-lg p-3 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-gray-800">
                    {TIPOS_INCIDENCIA[i.tipo_incidencia] ?? i.tipo_incidencia}
                  </p>
                  <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ESTADO_INCIDENCIA_UI[i.estado] ?? 'bg-gray-100 text-gray-600'}`}>
                    {i.estado}
                  </span>
                </div>
                <p className="text-sm text-gray-600">{i.descripcion}</p>
                {i.reportado_en && <p className="text-xs text-gray-400">{horaCorta(i.reportado_en)}</p>}
              </div>
            ))
          )}
        </section>
      )}

      {/* ----- finalizar ----- */}
      {enCurso && (
        <div className="flex flex-col gap-2">
          <button
            onClick={() => abrir('finalizar')}
            disabled={pendientes > 0}
            className="w-full py-4 rounded-xl text-white font-semibold text-base disabled:opacity-40"
            style={{ backgroundColor: '#ef4444' }}
          >
            Finalizar servicio
          </button>
          {pendientes > 0 && (
            <p className="text-xs text-center text-gray-500">
              Cierra u omite todas las subzonas para poder finalizar.
            </p>
          )}
        </div>
      )}

      {/* ----- modales ----- */}
      {modal === 'cerrar' && zonaSel && (
        <Modal
          titulo={`Cerrar ${zonaSel.codigo}`} color="#22c55e"
          error={errorModal} enviando={enviando}
          onCancelar={cerrarModal} onConfirmar={confirmarCierre}
        >
          <p className="text-sm text-gray-500">
            Los tachos se registran como vaciados y en buen estado. Marca solo los que tengan novedad.
          </p>
          {zonaSel.tachos.length === 0 && (
            <p className="text-sm text-gray-400">Esta subzona no tiene tachos.</p>
          )}
          {zonaSel.tachos.map((t) => {
            const n = novedades[t.id_tacho]
            return (
              <div key={t.id_tacho} className="border border-gray-200 rounded-xl p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-gray-800">{codigoTacho(t)}</p>
                  {n ? (
                    <button onClick={() => quitarNovedad(t.id_tacho)} className="text-sm text-gray-500">
                      Quitar novedad
                    </button>
                  ) : (
                    <button onClick={() => ponerNovedad(t.id_tacho)} className="text-sm text-amber-600 font-medium">
                      Reportar novedad
                    </button>
                  )}
                </div>

                {!n && <p className="text-xs text-green-600">✓ Vaciado, buen estado</p>}

                {n && (
                  <>
                    <select
                      value={n.estado_fisico}
                      onChange={(e) => cambiarNovedad(t.id_tacho, { estado_fisico: e.target.value })}
                      className={claseInput}
                    >
                      {ESTADOS_FISICOS.map((e) => (
                        <option key={e.valor} value={e.valor}>{e.texto}</option>
                      ))}
                    </select>
                    <label className="flex items-center gap-2 text-sm text-gray-700">
                      <input
                        type="checkbox" className="w-5 h-5"
                        checked={n.vaciado}
                        disabled={n.estado_fisico === 'ROBADO'}
                        onChange={(e) => cambiarNovedad(t.id_tacho, { vaciado: e.target.checked })}
                      />
                      Se pudo vaciar
                    </label>
                    <input
                      type="text" value={n.motivo}
                      onChange={(e) => cambiarNovedad(t.id_tacho, { motivo: e.target.value })}
                      placeholder={n.vaciado ? 'Detalle (opcional)' : 'Motivo'}
                      className={claseInput}
                    />
                  </>
                )}
              </div>
            )
          })}
          <textarea
            rows={2} value={observacion}
            onChange={(e) => setObservacion(e.target.value)}
            placeholder="Observación de la subzona (opcional)"
            className={claseInput}
          />
        </Modal>
      )}

      {modal === 'omitir' && zonaSel && (
        <Modal
          titulo={`Omitir ${zonaSel.codigo}`} color="#f59e0b"
          error={errorModal} enviando={enviando}
          onCancelar={cerrarModal} onConfirmar={confirmarOmision}
        >
          <textarea
            rows={3} value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="¿Por qué no se pudo recorrer? (mínimo 5 caracteres)"
            className={claseInput}
          />
          <p className="text-xs text-gray-500">
            Si fue por una vía bloqueada o una falla, repórtala también en la pestaña Incidencias.
          </p>
        </Modal>
      )}

      {modal === 'finalizar' && (
        <Modal
          titulo="Finalizar servicio" color="#ef4444"
          error={errorModal} enviando={enviando}
          onCancelar={cerrarModal} onConfirmar={confirmarFin}
        >
          <p className="text-sm text-gray-500">
            {servicio?.ruta_codigo} · {servicio?.placa}
          </p>
          <label className="flex flex-col gap-1 text-sm text-gray-600">
            Kilometraje final
            <input
              type="number" inputMode="numeric" min="0" value={kmFinal}
              onChange={(e) => setKmFinal(e.target.value)}
              className={claseInput}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm text-gray-600">
            Galones de combustible
            <input
              type="number" inputMode="decimal" min="0" step="0.1" value={galones}
              onChange={(e) => setGalones(e.target.value)}
              className={claseInput}
            />
          </label>
        </Modal>
      )}
    </div>
  )
}