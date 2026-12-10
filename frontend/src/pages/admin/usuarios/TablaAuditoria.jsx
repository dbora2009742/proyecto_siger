const ACCION_STYLE = {
  CREACION:    { label: 'CREAR CUENTA',  color: 'bg-emerald-100 text-emerald-700' },
  EDICION:     { label: 'EDITAR',        color: 'bg-blue-100 text-blue-700' },
  CAMBIO_ROL:  { label: 'EDITAR ROL',    color: 'bg-blue-100 text-blue-700' },
  BAJA:        { label: 'INHABILITAR',   color: 'bg-red-100 text-red-700' },
  ACTIVACION:  { label: 'ACTIVAR',       color: 'bg-emerald-100 text-emerald-700' },
  LOGIN:       { label: 'LOGIN',         color: 'bg-slate-100 text-slate-600' },
  LOGOUT:      { label: 'LOGOUT',        color: 'bg-slate-100 text-slate-600' },
}

const ROL_TEXTO = {
  ADMIN_FISCALIZADOR: 'Admin / Fiscalizador',
  RESPONSABLE_RUTA:   'Resp. de Ruta',
  OPERADOR_BALANZA:   'Op. de Balanza',
}

const CAMPO_TEXTO = {
  nombres_apellidos: 'Nombre',
  dni:               'DNI',
  dni_anterior:      'DNI anterior',
  correo:            'Correo',
  telefono:          'Teléfono',
  rol:               'Rol',
  rol_anterior:      'Rol anterior',
  activo:            'Activo',
  password_cambiada: 'Contraseña cambiada',
}


const formatValor = (clave, valor) => {
  if (typeof valor === 'boolean') return valor ? 'Sí' : 'No'
  if (clave === 'rol' || clave === 'rol_anterior') return ROL_TEXTO[valor] ?? valor
  return String(valor)
}

// Convierte detalle_json en un texto legible
const formatDetalle = (r) => {
  const d = r.detalle_json
  const partes = []

  if (r.afectado) partes.push(`Afectado: ${r.afectado}`)

  if (d && typeof d === 'object') {
    if (d.descripcion) {
      partes.push(d.descripcion)
    } else {
      Object.entries(d).forEach(([clave, valor]) => {
        if (valor === null || valor === undefined || valor === '') return
        partes.push(`${CAMPO_TEXTO[clave] ?? clave}: ${formatValor(clave, valor)}`)
      })
    }
  } else if (d) {
    partes.push(String(d))
  }

  return partes.length ? partes.join(' · ') : '—'
}

const formatFecha = (valor) =>
  new Date(valor).toLocaleString('es-PE', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  })

export default function TablaAuditoria({ registros }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">

      {/* Header */}
      <div className="bg-[#0b1329] px-4 lg:px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="w-32 h-0.5 bg-[#00b488] mb-2 rounded-full" />
          <h3 className="text-sm font-bold text-white">HISTORIAL RECIENTE DE AUDITORÍA</h3>
        </div>
        <span className="text-xs text-slate-400 bg-[#1e2c4a] px-3 py-1 rounded-md w-fit">
          Solo lectura · Últimos eventos
        </span>
      </div>

      {registros.length === 0 ? (
        <div className="py-12 text-center text-slate-400 text-sm">Sin eventos registrados</div>
      ) : (
        <>
          {/* Tarjetas: móvil y tablet */}
          <div className="lg:hidden grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 sm:p-4">
            {registros.map((r) => {
              const estilo = ACCION_STYLE[r.accion] ?? { label: r.accion, color: 'bg-slate-100 text-slate-600' }
              return (
                <div
                  key={r.id_auditoria}
                  className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4 min-w-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold ${estilo.color}`}>
                      {estilo.label}
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono">{formatFecha(r.fecha_hora)}</span>
                  </div>
                  <p className="text-xs text-slate-800">
                    <span className="text-[10px] font-bold text-slate-400 tracking-wide">ACTOR </span>
                    <span className="font-semibold">{r.actor ?? r.actor_nombre ?? '—'}</span>
                  </p>
                  <p className="text-xs text-slate-600 break-words">{formatDetalle(r)}</p>
                </div>
              )
            })}
          </div>

          {/* Tabla: desktop */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full min-w-[800px] text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  {['FECHA / HORA', 'ACTOR', 'ACCIÓN', 'DETALLE'].map((h) => (
                    <th key={h} className="px-5 py-3 text-[10px] font-bold text-slate-400 tracking-wide whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {registros.map((r, i) => {
                  const estilo = ACCION_STYLE[r.accion] ?? { label: r.accion, color: 'bg-slate-100 text-slate-600' }
                  return (
                    <tr
                      key={r.id_auditoria}
                      className={`border-b border-slate-100 ${i % 2 === 0 ? 'bg-white' : 'bg-slate-50/60'}`}
                    >
                      <td className="px-5 py-3.5 align-middle whitespace-nowrap">
                        <span className="text-xs text-slate-500 font-mono">{formatFecha(r.fecha_hora)}</span>
                      </td>
                      <td className="px-5 py-3.5 align-middle">
                        <span className="text-xs font-semibold text-slate-800">{r.actor ?? r.actor_nombre ?? '—'}</span>
                      </td>
                      <td className="px-5 py-3.5 align-middle">
                        <span className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold whitespace-nowrap ${estilo.color}`}>
                          {estilo.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 align-middle">
                        <span className="text-xs text-slate-600 break-words">{formatDetalle(r)}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
