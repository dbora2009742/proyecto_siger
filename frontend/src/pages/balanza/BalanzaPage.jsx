import { useCallback, useEffect, useState } from 'react'
import { getPendientes, getMisPesajes, registrarPesaje } from '../../services/pesajes.service'

const fmt = (n) => Number(n ?? 0).toLocaleString('es-PE')
const hora = (f) =>
  new Date(f).toLocaleTimeString('es-PE', {
    hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima',
  })
const errorDe = (e) => e.response?.data?.mensaje || e.message

export default function BalanzaPage() {
  const [pendientes, setPendientes] = useState([])
  const [mios, setMios] = useState([])
  const [sel, setSel] = useState(null)
  const [bruto, setBruto] = useState('')
  const [porcentaje, setPorcentaje] = useState('')
  const [contingencia, setContingencia] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [cargando, setCargando] = useState(true)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [ticket, setTicket] = useState(null)

  const cargar = useCallback(async () => {
    try {
      const [p, m] = await Promise.all([getPendientes(), getMisPesajes()])
      setPendientes(p.data.data)
      setMios(m.data.data)
    } catch (e) {
      setError(errorDe(e))
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => { cargar() }, [cargar])

  const limpiar = () => {
    setSel(null); setBruto(''); setPorcentaje('')
    setContingencia(false); setMotivo(''); setError('')
  }

  const brutoNum = Number(bruto)
  const tara = Number(sel?.tara_kg ?? 0)
  const neto = sel && brutoNum > 0 ? brutoNum - tara : null
  const invalido =
    !sel || !Number.isInteger(brutoNum) || brutoNum <= tara ||
    (contingencia && motivo.trim().length < 5)

  const confirmar = async () => {
    setEnviando(true); setError('')
    try {
      const { data } = await registrarPesaje(sel.id_servicio, {
        peso_bruto_kg: brutoNum,
        es_contingencia: contingencia,
        motivo_contingencia: contingencia ? motivo.trim() : undefined,
        porcentaje_llenado: porcentaje === '' ? undefined : Number(porcentaje),
      })
      setTicket(data.data)
      limpiar()
      cargar()
    } catch (e) {
      setError(errorDe(e))
    } finally {
      setEnviando(false)
    }
  }

  if (cargando) return <p className="text-gray-500 text-center mt-10">Cargando…</p>

  return (
    <div className="flex flex-col gap-4">
      {ticket && (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-4">
          <p className="text-green-700 font-semibold">✔ Pesaje registrado</p>
          <p className="text-sm text-green-800 mt-1">Ticket <b>{ticket.nro_ticket}</b></p>
          <p className="text-2xl font-bold text-green-700 mt-1">
            {fmt(ticket.peso_neto_kg)} kg netos
          </p>
          <button onClick={() => setTicket(null)} className="mt-2 text-sm underline text-green-700">
            Cerrar aviso
          </button>
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-2xl p-3 text-sm">
          {error}
        </div>
      )}

      {!sel ? (
        <section>
          <h2 className="font-semibold text-gray-800 mb-2">Camiones por pesar</h2>
          {pendientes.length === 0 ? (
            <p className="bg-white rounded-2xl p-6 text-center text-gray-400 shadow-sm">
              No hay camiones pendientes de pesar.
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {pendientes.map((s) => (
                <li key={s.id_servicio}>
                  <button
                    onClick={() => { setSel(s); setError(''); setTicket(null) }}
                    className="w-full text-left bg-white rounded-2xl p-4 shadow-sm active:scale-[0.99] transition"
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-xl font-bold text-gray-900">{s.placa}</span>
                      <span className="text-xs text-gray-500">
                        {s.hora_fin ? `Llegó ${hora(s.hora_fin)}` : s.turno}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">{s.ruta_codigo} · {s.ruta_nombre}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <section className="bg-white rounded-2xl p-4 shadow-sm flex flex-col gap-4">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-2xl font-bold text-gray-900">{sel.placa}</p>
              <p className="text-sm text-gray-600">{sel.ruta_codigo} · {sel.ruta_nombre}</p>
            </div>
            <button onClick={limpiar} className="text-sm text-gray-500 underline">Cambiar</button>
          </div>

          <div>
            <label className="block font-semibold text-gray-800 mb-1">Peso bruto (kg)</label>
            <input
              type="number" inputMode="numeric" min="1" autoFocus
              value={bruto} onChange={(e) => setBruto(e.target.value)}
              placeholder="0"
              className="w-full text-3xl font-bold border-2 border-gray-200 rounded-xl px-4 py-3 focus:border-green-500 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="bg-gray-100 rounded-xl p-3">
              <p className="text-xs text-gray-500">Tara</p>
              <p className="text-xl font-semibold">{fmt(tara)} kg</p>
            </div>
            <div className={`rounded-xl p-3 ${neto !== null && neto <= 0 ? 'bg-red-100' : 'bg-green-100'}`}>
              <p className="text-xs text-gray-500">Peso neto</p>
              <p className="text-xl font-semibold">{neto !== null ? `${fmt(neto)} kg` : '—'}</p>
            </div>
          </div>
          {neto !== null && neto <= 0 && (
            <p className="text-sm text-red-600">El peso bruto debe ser mayor que la tara.</p>
          )}

          <div>
            <label className="block text-sm text-gray-700 mb-1">Nivel de llenado % (opcional)</label>
            <input
              type="number" inputMode="numeric" min="0" max="100"
              value={porcentaje} onChange={(e) => setPorcentaje(e.target.value)}
              className="w-full border border-gray-200 rounded-lg px-3 py-2"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={contingencia}
                   onChange={(e) => setContingencia(e.target.checked)} />
            Pesaje de contingencia (balanza con falla)
          </label>
          {contingencia && (
            <textarea
              value={motivo} onChange={(e) => setMotivo(e.target.value)}
              maxLength={300} rows={2} placeholder="Motivo (mínimo 5 caracteres)"
              className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm"
            />
          )}

          <button
            disabled={invalido || enviando} onClick={confirmar}
            className="w-full bg-green-500 disabled:bg-gray-300 text-white text-lg font-semibold rounded-xl py-3.5"
          >
            {enviando ? 'Registrando…' : 'Registrar pesaje'}
          </button>
        </section>
      )}

      <section>
        <h2 className="font-semibold text-gray-800 mb-2">Mis pesajes de hoy ({mios.length})</h2>
        {mios.length === 0 ? (
          <p className="text-sm text-gray-400">Aún no registras pesajes hoy.</p>
        ) : (
          <ul className="flex flex-col gap-1">
            {mios.map((p) => (
              <li key={p.id_pesaje}
                  className={`bg-white rounded-xl px-3 py-2 flex justify-between text-sm shadow-sm ${p.estado === 'ANULADO' ? 'opacity-50 line-through' : ''}`}>
                <span>{hora(p.fecha_hora)} · {p.placa}</span>
                <b>{fmt(p.peso_neto_kg)} kg</b>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}