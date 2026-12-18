export const RUTA_INICIO = {
  ADMIN_FISCALIZADOR: '/usuarios',
  RESPONSABLE_RUTA: '/mi-ruta',
  OPERADOR_BALANZA: '/balanza',
}

export const rutaInicio = (rol) => RUTA_INICIO[rol] ?? '/login'

export const getUsuario = () => {
  try {
    return JSON.parse(localStorage.getItem('usuario'))
  } catch {
    return null
  }
}

export const cerrarSesion = () => {
  localStorage.removeItem('token')
  localStorage.removeItem('usuario')
  window.location.replace('/login')
}
