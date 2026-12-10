import { useOutletContext } from 'react-router-dom'
import { getUsuario, cerrarSesion } from '../../utils/roles'

const GPS_TEXTO = {
  inactivo:    'Inactivo (se activa al iniciar un servicio)',
  buscando:    'Buscando señal…',
  ok:          'Enviando ubicación',
  error:       'Sin señal, reintentando',
  sin_permiso: 'Bloqueado: actívalo en el navegador',
}

function Fila({ etiqueta, valor }) {
  return (
    <div className="flex flex-col gap-0.5 py-3 border-b border-gray-100 last:border-0">
      <span className="text-xs font-semibold text-gray-400 uppercase tracking-wide">{etiqueta}</span>
      <span className="text-sm text-gray-800 break-words">{valor || '—'}</span>
    </div>
  )
}

export default function PerfilPage() {
  const usuario = getUsuario()
  const { enCurso, estadoGps } = useOutletContext()

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-xl font-bold text-gray-800">Mi perfil</h1>

      <div className="bg-white rounded-xl shadow-sm px-4">
        <Fila etiqueta="Nombre" valor={usuario?.nombres_apellidos} />
        <Fila etiqueta="Correo" valor={usuario?.correo ?? usuario?.email} />
        <Fila etiqueta="Rol" valor="Responsable de ruta" />
      </div>

      <div className="bg-white rounded-xl shadow-sm px-4">
        <Fila
          etiqueta="Servicio en curso"
          valor={enCurso ? `${enCurso.ruta_codigo} · ${enCurso.placa}` : 'Ninguno'}
        />
        <Fila etiqueta="GPS" valor={GPS_TEXTO[estadoGps]} />
      </div>

      <button
        onClick={cerrarSesion}
        className="w-full py-4 rounded-xl border border-red-200 text-red-600 font-semibold"
      >
        Cerrar sesión
      </button>
    </div>
  )
}