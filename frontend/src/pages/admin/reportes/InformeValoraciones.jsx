const fechaHora = (iso) =>
  iso
    ? new Date(iso).toLocaleString('es-PE', {
        timeZone: 'America/Lima',
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
      })
    : '—'

const ubicacion = (v) =>
  v.ubicacion_verificada
    ? `Verificada${v.distancia_m != null ? ` · ${v.distancia_m} m` : ''}`
    : v.distancia_m != null ? `No verificada · ${v.distancia_m} m` : 'Sin dato'

function Cifra({ titulo, valor }) {
  return (
    <div className="border border-slate-300 rounded px-3 py-2">
      <p className="text-[10px] font-semibold uppercase text-slate-500">{titulo}</p>
      <p className="text-lg font-extrabold">{valor}</p>
    </div>
  )
}

/* Notas que acompañan al informe (las usa la hoja) */
export const notasValoraciones = (datos, detalle) => {
  const r = datos.resumen
  const notas = [
    'El promedio general incluye todas las valoraciones, tengan o no la ubicación verificada.',
    `Una valoración se considera baja con 1 o 2 estrellas. Verificadas: ${r.verificadas} de ${r.total}.`,
    'No se incluyen datos de control antifraude (huellas ni direcciones de red).',
  ]
  if (detalle && datos.valoraciones.length >= datos.limite)
    notas.push(`El detalle se limita a las ${datos.limite} valoraciones más recientes. Acota el periodo para ver el resto.`)
  return notas
}

export default function InformeValoraciones({ datos, detalle }) {
  const r = datos.resumen
  return (
    <>
      <section className="seccion">
        <h2 className="text-xs font-extrabold uppercase mb-2">1. Resumen</h2>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          <Cifra titulo="Promedio general" valor={r.total ? r.promedio.toFixed(2) : '—'} />
          <Cifra titulo="Prom. verificadas" valor={r.promedio_verificadas != null ? r.promedio_verificadas.toFixed(2) : '—'} />
          <Cifra titulo="Valoraciones" valor={r.total} />
          <Cifra titulo="Bajas (1 a 2)" valor={r.bajas} />
          <Cifra titulo="Verificadas" valor={`${r.verificadas} de ${r.total}`} />
        </div>
      </section>

      <section className="seccion">
        <h2 className="text-xs font-extrabold uppercase mb-2">2. Promedio por subzona</h2>
        <table className="tabla w-full border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100">
              <th className="border border-slate-300 px-2 py-1 text-left">Subzona</th>
              <th className="border border-slate-300 px-2 py-1 text-right">Promedio</th>
              <th className="border border-slate-300 px-2 py-1 text-right">Valoraciones</th>
              <th className="border border-slate-300 px-2 py-1 text-right">Bajas</th>
            </tr>
          </thead>
          <tbody>
            {datos.por_subzona.length === 0 && (
              <tr><td colSpan={4} className="border border-slate-300 px-2 py-3 text-center text-slate-500">
                Sin valoraciones en el periodo.
              </td></tr>
            )}
            {datos.por_subzona.map((s) => (
              <tr key={s.id_subzona}>
                <td className="border border-slate-300 px-2 py-1">{s.subzona_codigo ?? '—'} · {s.subzona_nombre}</td>
                <td className="border border-slate-300 px-2 py-1 text-right font-semibold">{s.promedio.toFixed(2)}</td>
                <td className="border border-slate-300 px-2 py-1 text-right">{s.total}</td>
                <td className="border border-slate-300 px-2 py-1 text-right">{s.bajas}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-[11px] text-slate-500 mt-1">Ordenado de menor a mayor promedio.</p>
      </section>

      {detalle && (
        <section className="seccion">
          <h2 className="text-xs font-extrabold uppercase mb-2">3. Detalle de valoraciones</h2>
          <table className="tabla w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100">
                <th className="border border-slate-300 px-2 py-1 text-left">Fecha</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Subzona</th>
                <th className="border border-slate-300 px-2 py-1 text-center">Puntos</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Comentario</th>
                <th className="border border-slate-300 px-2 py-1 text-left">Ubicación</th>
              </tr>
            </thead>
            <tbody>
              {datos.valoraciones.length === 0 && (
                <tr><td colSpan={5} className="border border-slate-300 px-2 py-3 text-center text-slate-500">
                  Sin valoraciones en el periodo.
                </td></tr>
              )}
              {datos.valoraciones.map((v) => (
                <tr key={v.id_valoracion}>
                  <td className="border border-slate-300 px-2 py-1 whitespace-nowrap">{fechaHora(v.fecha_hora)}</td>
                  <td className="border border-slate-300 px-2 py-1">{v.subzona_codigo ?? '—'}</td>
                  <td className={`border border-slate-300 px-2 py-1 text-center ${v.puntuacion <= 2 ? 'font-bold' : ''}`}>
                    {v.puntuacion} / 5
                  </td>
                  <td className="border border-slate-300 px-2 py-1">{v.comentario || 'Sin comentario'}</td>
                  <td className="border border-slate-300 px-2 py-1">{ubicacion(v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </>
  )
}