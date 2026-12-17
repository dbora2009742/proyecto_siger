import { useCallback, useEffect, useState } from 'react'
import Swal from 'sweetalert2'
import { Scale, Ban, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react'
import { getPesajes, anularPesaje } from '../../../services/pesajes.service'

const LIMITE = 20

const ESTADO = {
  REGISTRADO: { label: 'Registrado', cls: 'bg-emerald-100 text-emerald-700' },
  ANULADO:    { label: 'Anulado',    cls: 'bg-red-100 text-red-700' },
}

const hoyLima = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date())

const haceDias = (n) => {
  const d = new Date(`${hoyLima()}T12:00:00`)
  d.setDate(d.getDate() - n)
  return new Intl.DateTimeFormat('en-CA').format(d)
}

const fechaHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString('es-PE', {
        timeZone: 'America/Lima', day: '2-digit', month: '2-digit',
        hour: '2-digit', minute: '2-digit',
      })
    : '—'

const kg = (n) => Number(n ?? 0).toLocaleString('es-PE')

const msgError = (err, fallback) =>
  err.response?.data?.mensaje || err.response?.data?.message || fallback

const CAMPO =
  'border border-slate-200 rounded-lg px-3 py-2 text-sm bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#00b488]/40 focus:border-[#00b488]'

const TH = 'px-4 py-3 text-[11px] font-semibold uppercase tracking-wide text-slate-400'

function Tarjeta({ titulo, valor, punto }) {
  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-200 px-4 py-3">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <span className={`w-2 h-2 rounded-full ${punto}`} />
        {titulo}
      </div>
      <p className="text-3xl font-extrabold text-[#0d1f2d] leading-tight mt-1">{valor}</p>
    </div>
  )
}

export default function PesajesAdminPage() {
  const [desde, setDesde] = useState(haceDias(6))
  const [hasta, setHasta] = useState(hoyLima())
  const [idRuta, setIdRuta] = useState('')
  const [estado, setEstado] = useState('')
  const [pagina, setPagina] = useState(1)
  const [datos, setDatos] = useState(null)
  const [rutas, setRutas] = useState({})
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')

  const cargar = useCallback(async () => {
    setCargando(true)
    try {
      const params = { pagina, limite: LIMITE }
      if (desde) params.desde = desde
      if (hasta) params.hasta = hasta
      if (idRuta) params.id_ruta = idRuta
      if (estado) params.estado = estado
      const { data } = await getPesajes(params)
      setDatos(data.data)
      setRutas((prev) => {
        const sig = { ...prev }
        data.data.items.forEach((p) => {
          sig[p.id_ruta] = `${p.ruta_codigo} · ${p.ruta_nombre}`
        })
        return sig
      })
      setError('')
    } catch (err) {
      setError(msgError(err, 'No se pudo cargar el historial de pesajes'))
    } finally {
      setCargando(false)
    }
  }, [desde, hasta, idRuta, estado, pagina])

  useEffect(() => { cargar() }, [cargar])

  const cambiar = (setter) => (e) => {
    setter(e.target.value)
    setPagina(1)
  }

  const anular = async (p) => {
    const { value: motivo, isConfirmed } = await Swal.fire({
      title: `Anular ${p.nro_ticket}`,
      html: `Se anulará el pesaje de <b>${kg(p.peso_neto_kg)} kg</b> de la ruta
             <b>${p.ruta_codigo}</b>. El servicio quedará disponible para pesarse de nuevo.`,
      icon: 'warning',
      input: 'textarea',
      inputPlaceholder: 'Motivo de la anulación',
      inputAttributes: { maxlength: 300 },
      showCancelButton: true,
      confirmButtonText: 'Anular pesaje',
      cancelButtonText: 'Volver',
      confirmButtonColor: '#dc2626',
      inputValidator: (v) =>
        !v || v.trim().length < 5 ? 'Escribe un motivo de al menos 5 caracteres' : null,
    })
    if (!isConfirmed) return
    try {
      await anularPesaje(p.id_pesaje, motivo.trim())
      await Swal.fire('Listo', 'El pesaje fue anulado.', 'success')
      cargar()
    } catch (err) {
      Swal.fire('Error', msgError(err, 'No se pudo anular el pesaje'), 'error')
    }
  }

  const r = datos?.resumen
  const items = datos?.items ?? []
  const totalPaginas = Math.max(1, Math.ceil((r?.total_registros ?? 0) / LIMITE))

  return (
        <div className="flex flex-col gap-4 pt-1 px-3 sm:px-6 pb-6 min-h-full bg-slate-100">
      {/* Encabezado */}
      <div className="flex items-center gap-4 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl px-4 sm:px-5 py-4">
        <div className="w-11 h-11 rounded-xl bg-teal-100 text-[#00b488] flex items-center justify-center shrink-0">
          <Scale size={22} />
        </div>
        <div className="min-w-0">
          <h1 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-wide uppercase">
            Pesajes en balanza
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Historial de descargas, toneladas netas y anulaciones
          </p>
        </div>
      </div>

      {/* Totales */}
      {r && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Tarjeta titulo="Toneladas netas"
            valor={Number(r.neto_toneladas).toLocaleString('es-PE', { maximumFractionDigits: 2 })}
            punto="bg-sky-500" />
          <Tarjeta titulo="Pesajes válidos" valor={r.pesajes_validos} punto="bg-emerald-500" />
          <Tarjeta titulo="Anulados" valor={r.anulados} punto="bg-red-500" />
          <Tarjeta titulo="Total de registros" valor={r.total_registros} punto="bg-amber-500" />
        </div>
      )}

      {/* Filtros */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-3 flex flex-wrap items-center gap-2">
        <input type="date" value={desde} max={hasta || undefined}
          onChange={cambiar(setDesde)} className={CAMPO} aria-label="Desde" />
        <span className="text-slate-300 text-sm">→</span>
        <input type="date" value={hasta} min={desde || undefined}
          onChange={cambiar(setHasta)} className={CAMPO} aria-label="Hasta" />
        <select value={idRuta} onChange={cambiar(setIdRuta)} className={CAMPO}>
          <option value="">Todas las rutas</option>
          {Object.entries(rutas).map(([id, nombre]) => (
            <option key={id} value={id}>{nombre}</option>
          ))}
        </select>
        <select value={estado} onChange={cambiar(setEstado)} className={CAMPO}>
          <option value="">Todos los estados</option>
          <option value="REGISTRADO">Registrado</option>
          <option value="ANULADO">Anulado</option>
        </select>
        <button
          onClick={cargar}
          className="ml-auto inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white bg-[#00b488] hover:opacity-90"
        >
          <RefreshCw size={15} className={cargando ? 'animate-spin' : ''} /> Actualizar
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">{error}</div>
      )}

      {/* Tabla */}
      <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-100">
              <tr>
                <th className={`${TH} text-left`}>Ticket</th>
                <th className={`${TH} text-left`}>Fecha</th>
                <th className={`${TH} text-left`}>Ruta</th>
                <th className={`${TH} text-left`}>Vehículo</th>
                <th className={`${TH} text-right`}>Bruto (kg)</th>
                <th className={`${TH} text-right`}>Tara (kg)</th>
                <th className={`${TH} text-right`}>Neto (kg)</th>
                <th className={`${TH} text-left`}>Operador</th>
                <th className={`${TH} text-left`}>Estado</th>
                <th className={TH} />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {cargando && !datos && (
                <tr><td colSpan={10} className="text-center text-slate-400 py-10">Cargando…</td></tr>
              )}
              {!cargando && items.length === 0 && (
                <tr><td colSpan={10} className="text-center text-slate-400 py-10">
                  No hay pesajes para los filtros elegidos.
                </td></tr>
              )}
              {items.map((p) => {
                const e = ESTADO[p.estado] ?? ESTADO.REGISTRADO
                return (
                  <tr key={p.id_pesaje}
                    className={`hover:bg-slate-50/60 ${p.estado === 'ANULADO' ? 'bg-red-50/30' : ''}`}>
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-bold text-slate-800">{p.nro_ticket}</p>
                      {p.es_contingencia && (
                        <span title={p.motivo_contingencia}
                          className="inline-block mt-1 text-[10px] font-bold text-amber-700 bg-amber-100 rounded px-1.5">
                          Contingencia
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{fechaHora(p.fecha_hora)}</td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-slate-800">{p.ruta_codigo}</p>
                      <p className="text-xs text-slate-400">{p.ruta_nombre} · {p.turno}</p>
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-700">{p.placa}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{kg(p.peso_bruto_kg)}</td>
                    <td className="px-4 py-3 text-right text-slate-600">{kg(p.tara_kg)}</td>
                    <td className="px-4 py-3 text-right font-extrabold text-[#0d1f2d]">{kg(p.peso_neto_kg)}</td>
                    <td className="px-4 py-3 text-slate-600">{p.registrado_por}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${e.cls}`}>{e.label}</span>
                      {p.estado === 'ANULADO' && p.motivo_anulacion && (
                        <p className="text-[11px] text-slate-400 mt-1 max-w-[180px] truncate" title={p.motivo_anulacion}>
                          {p.motivo_anulacion}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {p.estado === 'REGISTRADO' && (
                        <button onClick={() => anular(p)} title="Anular pesaje"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-600 text-xs font-semibold hover:bg-red-100">
                          <Ban size={13} /> Anular
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-slate-100 text-xs text-slate-500">
          <span>Página {pagina} de {totalPaginas}</span>
          <div className="flex gap-1.5">
            <button
              onClick={() => setPagina((p) => Math.max(1, p - 1))}
              disabled={pagina <= 1 || cargando}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Página anterior"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
              disabled={pagina >= totalPaginas || cargando}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Página siguiente"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        {/* Nota */}
        <div className="flex items-center gap-2 px-4 py-2 bg-emerald-50 border-t border-emerald-100 text-xs text-slate-600">
          <span className="w-2 h-2 rounded-full bg-[#00b488] shrink-0" />
          <span>
            <b>Neto (kg)</b> = bruto − tara del vehículo. Los pesajes anulados no suman a las toneladas.
          </span>
        </div>
      </div>
    </div>
  )
}