const kg = (n) => Number(n ?? 0).toLocaleString('es-PE')
const tn = (n) => (Number(n ?? 0) / 1000).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const fechaHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString('es-PE', {
        timeZone: 'America/Lima',
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      })
    : '—'

const TH = 'border border-slate-300 px-2 py-1 text-left'
const TD = 'border border-slate-300 px-2 py-1 align-top'

function Cifra({ titulo, valor }) {
  return (
    <div className="border border-slate-300 rounded px-3 py-2">
      <p className="text-[10px] font-semibold uppercase text-slate-500">{titulo}</p>
      <p className="text-lg font-extrabold">{valor}</p>
    </div>
  )
}

const truncado = (datos) => datos.items.length < datos.resumen.total_registros

export const notasPesajes = (datos) => {
  const notas = [
    'Los totales del resumen cubren todo el periodo. El neto solo suma tickets en estado Registrado; los anulados no se cuentan.',
    'El peso promedio es el neto total dividido entre los tickets registrados.',
    'Un ticket de contingencia es un pesaje registrado de forma manual, con su motivo en el detalle.',
  ]
  if (truncado(datos))
    notas.push(
      `Se incluyen ${datos.items.length} de ${datos.resumen.total_registros} tickets (tope del informe: ${datos.tope}). ` +
      'La tabla por ruta y el conteo de contingencias son parciales. Acota el periodo para verlos completos.'
    )
  return notas
}

export default function InformePesajes({ datos, detalle }) {
  const { items, resumen } = datos

  const validos = items.filter((p) => p.estado === 'REGISTRADO')
  const contingencias = validos.filter((p) => p.es_contingencia).length
  const promedio = resumen.pesajes_validos ? kg(Math.round(resumen.neto_kg / resumen.pesajes_validos)) : '—'

  const porRuta = {}
  for (const p of validos) {
    const k = p.ruta_codigo
    porRuta[k] ??= { nombre: p.ruta_nombre, tickets: 0, neto: 0 }
    porRuta[k].tickets += 1
    porRuta[k].neto += Number(p.peso_neto_kg)
  }
  const filasRuta = Object.entries(porRuta).sort((a, b) => b[1].neto - a[1].neto)

  return (
    <>
      <section className="seccion">
        <h2 className="text-xs font-extrabold uppercase mb-2">1. Resumen</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <Cifra titulo="Neto total" valor={`${kg(resumen.neto_kg)} kg`} />
          <Cifra titulo="Toneladas" valor={tn(resumen.neto_kg)} />
          <Cifra titulo="Prom. por ticket" valor={promedio === '—' ? '—' : `${promedio} kg`} />
          <Cifra titulo="Tickets registrados" valor={resumen.pesajes_validos} />
          <Cifra titulo="Tickets anulados" valor={resumen.anulados} />
          <Cifra titulo="Contingencias" valor={contingencias} />
        </div>
      </section>

      <section className="seccion">
        <h2 className="text-xs font-extrabold uppercase mb-2">2. Neto por ruta</h2>
        <table className="tabla w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className={TH}>Ruta</th>
              <th className={`${TH} text-right`}>Tickets</th>
              <th className={`${TH} text-right`}>Neto (kg)</th>
              <th className={`${TH} text-right`}>Toneladas</th>
            </tr>
          </thead>
          <tbody>
            {filasRuta.length === 0 && (
              <tr><td colSpan={4} className={`${TD} py-3 text-center text-slate-500`}>
                Sin pesajes registrados en el periodo.
              </td></tr>
            )}
            {filasRuta.map(([codigo, r]) => (
              <tr key={codigo}>
                <td className={TD}>{codigo} · {r.nombre}</td>
                <td className={`${TD} text-right`}>{r.tickets}</td>
                <td className={`${TD} text-right font-semibold`}>{kg(r.neto)}</td>
                <td className={`${TD} text-right`}>{tn(r.neto)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-[11px] text-slate-500 mt-1">Ordenado de mayor a menor neto.</p>
      </section>

      {detalle && (
        <section className="seccion">
          <h2 className="text-xs font-extrabold uppercase mb-2">3. Detalle de tickets</h2>
          <table className="tabla w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className={TH}>Ticket / fecha</th>
                <th className={TH}>Ruta / vehículo</th>
                <th className={`${TH} text-right`}>Bruto</th>
                <th className={`${TH} text-right`}>Tara</th>
                <th className={`${TH} text-right`}>Neto</th>
                <th className={TH}>Operador</th>
                <th className={TH}>Estado</th>
              </tr>
            </thead>
            <tbody>
              {items.length === 0 && (
                <tr><td colSpan={7} className={`${TD} py-3 text-center text-slate-500`}>
                  Sin tickets en el periodo.
                </td></tr>
              )}
              {items.map((p) => {
                const anulado = p.estado === 'ANULADO'
                return (
                  <tr key={p.id_pesaje}>
                    <td className={TD}>
                      <p className="font-semibold whitespace-nowrap">{p.nro_ticket}</p>
                      <p className="text-slate-500 whitespace-nowrap">{fechaHora(p.fecha_hora)}</p>
                    </td>
                    <td className={TD}>
                      <p>{p.ruta_codigo}</p>
                      <p className="text-slate-500">{p.placa}</p>
                    </td>
                    <td className={`${TD} text-right`}>{kg(p.peso_bruto_kg)}</td>
                    <td className={`${TD} text-right`}>{kg(p.tara_kg)}</td>
                    <td className={`${TD} text-right font-semibold ${anulado ? 'line-through' : ''}`}>
                      {kg(p.peso_neto_kg)}
                    </td>
                    <td className={TD}>{p.registrado_por || 'Sin dato'}</td>
                    <td className={TD}>
                      <p className={anulado ? 'font-bold' : ''}>{anulado ? 'Anulado' : 'Registrado'}</p>
                      {p.es_contingencia && (
                        <p className="text-slate-600">Contingencia: {p.motivo_contingencia || 'Sin motivo'}</p>
                      )}
                      {anulado && (
                        <p className="text-slate-600">Motivo: {p.motivo_anulacion || 'Sin dato'}</p>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}
    </>
  )
}