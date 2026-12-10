import { Navigate, Outlet } from 'react-router-dom'
import { getUsuario, rutaInicio } from '../../utils/roles'

export default function RutaProtegida({ roles }) {
  const token = localStorage.getItem('token')
  const usuario = getUsuario()

  if (!token || !usuario) return <Navigate to="/login" replace />
  if (!roles.includes(usuario.rol)) return <Navigate to={rutaInicio(usuario.rol)} replace />

  return <Outlet />
}