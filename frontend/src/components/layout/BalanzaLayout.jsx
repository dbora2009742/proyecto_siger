import { Outlet } from 'react-router-dom'
import logo from '../../assets/logo.png'
import { getUsuario, cerrarSesion } from '../../utils/roles'

export default function BalanzaLayout() {
  const usuario = getUsuario()

  return (
    <div className="min-h-screen" style={{ backgroundColor: '#f1f5f9' }}>
      <header
        className="sticky top-0 z-20 flex items-center justify-between px-4 h-14 shadow"
        style={{ backgroundColor: '#0d1f2d' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <img src={logo} alt="SIGER" className="w-8 h-8 object-contain" />
          <div className="min-w-0">
            <p className="text-white text-sm font-semibold leading-tight truncate">
              {usuario?.nombres_apellidos ?? 'Operador de balanza'}
            </p>
            <p className="text-white/50 text-xs leading-tight">
              Operador de balanza{usuario?.punto_asignado ? ` · ${usuario.punto_asignado}` : ''}
            </p>
          </div>
        </div>
        <button
          onClick={cerrarSesion}
          className="text-sm text-white/80 border border-white/20 rounded-lg px-3 py-1.5 hover:bg-white/10"
        >
          Salir
        </button>
      </header>

      <main className="max-w-md mx-auto p-4 pb-8">
        <Outlet />
      </main>
    </div>
  )
}
