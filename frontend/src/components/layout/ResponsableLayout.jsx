import { useCallback, useEffect, useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import logo from '../../assets/logo.png'
import { getUsuario, cerrarSesion } from '../../utils/roles'
import { getServiciosHoy } from '../../services/servicios.service'
import useRastreoGPS from '../../hooks/useRastreoGPS'

const GPS_UI = {
  inactivo:    { texto: 'GPS inactivo',                                   punto: 'bg-gray-400' },
  buscando:    { texto: 'Buscando señal GPS…',                            punto: 'bg-amber-400' },
  ok:          { texto: 'Ubicación enviándose',                           punto: 'bg-green-500' },
  error:       { texto: 'Sin señal: reintentando…',                       punto: 'bg-red-500' },
  sin_permiso: { texto: 'Ubicación bloqueada. Actívala en el navegador.', punto: 'bg-red-500' },
}

const claseTab = ({ isActive }) =>
  `flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-xs font-medium ${
    isActive ? 'text-green-600' : 'text-gray-500'
  }`

const claseTabOff =
  'flex-1 flex flex-col items-center justify-center gap-0.5 py-2 text-xs font-medium text-gray-300'

export default function ResponsableLayout() {
  const usuario = getUsuario()
  const navigate = useNavigate()
  const [servicios, setServicios] = useState([])
  const [version, setVersion] = useState(0)
  const [avisoSalir, setAvisoSalir] = useState(false)

  const leer = useCallback(async () => {
    try {
      const { data } = await getServiciosHoy()
      setServicios(data.data)
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.clear()
        window.location.href = '/login'
      }
    }
  }, [])

  /* Las páginas llaman a esto tras iniciar/finalizar; sube `version` para que se recarguen */
  const refrescar = useCallback(async () => {
    await leer()
    setVersion((v) => v + 1)
  }, [leer])

  useEffect(() => { leer() }, [leer])

  const enCurso = servicios.find((s) => s.estado === 'EN_CURSO') ?? null
  const estadoGps = useRastreoGPS(enCurso?.id_servicio, refrescar)
  const gps = GPS_UI[estadoGps]

  /* Aviso genérico del navegador al cerrar pestaña o ventana con servicio abierto */
  useEffect(() => {
    if (!enCurso) return undefined
    const aviso = (e) => { e.preventDefault(); e.returnValue = '' }
    window.addEventListener('beforeunload', aviso)
    return () => window.removeEventListener('beforeunload', aviso)
  }, [enCurso])

  const pedirSalir = () => {
    if (enCurso) setAvisoSalir(true)
    else cerrarSesion()
  }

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
              {usuario?.nombres_apellidos ?? 'Responsable de ruta'}
            </p>
            <p className="text-white/50 text-xs leading-tight">Responsable de ruta</p>
          </div>
        </div>
        <button
          onClick={pedirSalir}
          className="text-sm text-white/80 border border-white/20 rounded-lg px-3 py-1.5 hover:bg-white/10"
        >
          Salir
        </button>
      </header>

      {enCurso && (
        <div className="sticky top-14 z-10 flex items-center gap-2 px-4 py-2 bg-white border-b border-gray-200">
          <span className={`w-2.5 h-2.5 rounded-full ${gps.punto}`} />
          <p className="text-xs text-gray-700">{gps.texto}</p>
        </div>
      )}

      <main className="max-w-md mx-auto p-4 pb-24">
        <Outlet context={{ enCurso, refrescar, version, estadoGps }} />
      </main>

      <nav className="fixed bottom-0 inset-x-0 z-20 bg-white border-t border-gray-200">
        <div className="max-w-md mx-auto flex">
          <NavLink to="/mi-ruta" end className={claseTab}>
            <span className="text-lg">📋</span>
            Servicios
          </NavLink>

          {enCurso ? (
            <NavLink to={`/mi-ruta/servicio/${enCurso.id_servicio}`} className={claseTab}>
              <span className="relative text-lg">
                🚛
                <span className="absolute -top-0.5 -right-1.5 w-2.5 h-2.5 rounded-full bg-red-500 border border-white" />
              </span>
              Recorrido
            </NavLink>
          ) : (
            <span className={claseTabOff}>
              <span className="text-lg">🚛</span>
              Recorrido
            </span>
          )}

          <NavLink to="/mi-ruta/incidencias" className={claseTab}>
            <span className="text-lg">⚠️</span>
            Incidencias
          </NavLink>

          <NavLink to="/mi-ruta/perfil" className={claseTab}>
            <span className="text-lg">👤</span>
            Perfil
          </NavLink>
        </div>
      </nav>

      {avisoSalir && enCurso && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm p-5 flex flex-col gap-3 shadow-xl">
            <h2 className="text-lg font-bold text-gray-800">⚠️ Servicio en curso</h2>
            <p className="text-sm text-gray-600">
              Aún no finalizaste tu servicio. Si cierras sesión ahora, el servicio
              seguirá abierto y el <strong>GPS se detendrá</strong>.
            </p>
            <p className="text-sm text-gray-600">
              Si ya terminaste el recorrido, finalízalo antes de salir.
            </p>
            <div className="flex gap-2 mt-1">
              <button
                onClick={() => { setAvisoSalir(false); cerrarSesion() }}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-medium"
              >
                Salir igual
              </button>
              <button
                onClick={() => {
                  setAvisoSalir(false)
                  navigate(`/mi-ruta/servicio/${enCurso.id_servicio}`)
                }}
                className="flex-1 py-2.5 rounded-xl bg-green-500 text-white font-semibold"
              >
                Volver y finalizar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}