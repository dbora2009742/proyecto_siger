import { ErrorNegocio } from '../utils/servicios.sync.js'
import * as repo from '../repositories/recursos.repository.js'
import { borrarPorUrl } from '../middlewares/upload.middleware.js'
import { obtenerMiniatura } from '../utils/miniatura.js'

export const listarAdmin = (filtros) => repo.listar({ ...filtros, soloPublicados: false })
export const listarPublico = (filtros) => repo.listar({ ...filtros, soloPublicados: true })

export const crear = async (idAdmin, datos, portadaUrl) => {
  if (!datos.enlace && !portadaUrl)
    throw new ErrorNegocio(400, 'Sube una imagen o indica un enlace para el material.')

    const portada = portadaUrl ?? (datos.enlace ? await obtenerMiniatura(datos.enlace) : null)

  return repo.crear({
    creadoPor: idAdmin,
    titulo: datos.titulo,
    descripcion: datos.descripcion ?? null,
    categoria: datos.categoria,
    materialUrl: datos.enlace ?? portadaUrl,
    portadaUrl: portada,
    publicado: datos.publicado ?? false,
  })

}

export const actualizar = async (id, datos, portadaNueva) => {
  const actual = await repo.obtener(id)
  if (!actual) throw new ErrorNegocio(404, 'Recurso no encontrado.')

    let portadaUrl = portadaNueva ?? actual.imagen_portada_url
  // Sin imagen subida por el admin: se intenta la vista previa del enlace
    if (!portadaNueva && datos.enlace && !/^(\/uploads\/|https:\/\/res\.cloudinary\.com\/)/.test(actual.imagen_portada_url ?? '')) {
    portadaUrl = (await obtenerMiniatura(datos.enlace)) ?? actual.imagen_portada_url
  }

  // Si el material era la propia imagen, sigue a la imagen nueva
  const materialEraImagen = actual.material_url === actual.imagen_portada_url
  let materialUrl = actual.material_url
  if (datos.enlace) materialUrl = datos.enlace
  else if (portadaNueva && materialEraImagen) materialUrl = portadaNueva

  const r = await repo.actualizar(id, {
    titulo: datos.titulo,
    descripcion: datos.descripcion ?? null,
    categoria: datos.categoria,
    materialUrl,
    portadaUrl,
    publicado: datos.publicado ?? actual.publicado,
  })

  if (portadaNueva) borrarPorUrl(actual.imagen_portada_url)
  return r
}

export const cambiarPublicado = async (id, publicado) => {
  const r = await repo.cambiarPublicado(id, publicado)
  if (!r) throw new ErrorNegocio(404, 'Recurso no encontrado.')
  return r
}

export const eliminar = async (id) => {
  const r = await repo.eliminar(id)
  if (!r) throw new ErrorNegocio(404, 'Recurso no encontrado.')
  borrarPorUrl(r.imagen_portada_url)
  borrarPorUrl(r.material_url)
  return { id_recurso: r.id_recurso }
}

export const registrarVista = async (id) => {
  const r = await repo.sumarVista(id)
  if (!r) throw new ErrorNegocio(404, 'Recurso no disponible.')
  return r
}