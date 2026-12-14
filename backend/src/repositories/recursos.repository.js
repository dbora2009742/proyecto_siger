import pool from '../config/db.js'

const COLUMNAS = `id_recurso, creado_por, titulo, descripcion, categoria::text AS categoria,
                  material_url, imagen_portada_url, publicado, visualizaciones, creado_en`

export const listar = async ({ categoria, buscar, soloPublicados }) => {
  const params = []
  let filtros = ''
  if (soloPublicados) filtros += ' AND publicado = true'
  if (categoria) { params.push(categoria); filtros += ` AND categoria = $${params.length}::categoria_recurso` }
  if (buscar)    { params.push(`%${buscar}%`); filtros += ` AND titulo ILIKE $${params.length}` }

  const { rows } = await pool.query(
    `SELECT ${COLUMNAS} FROM recurso_educativo WHERE true${filtros} ORDER BY creado_en DESC`,
    params
  )
  return rows
}

export const obtener = async (id) => {
  const { rows: [r] } = await pool.query(
    `SELECT ${COLUMNAS} FROM recurso_educativo WHERE id_recurso = $1`, [id]
  )
  return r
}

export const crear = async (d) => {
  const { rows: [r] } = await pool.query(
    `INSERT INTO recurso_educativo
       (creado_por, titulo, descripcion, categoria, material_url, imagen_portada_url, publicado)
     VALUES ($1, $2, $3, $4::categoria_recurso, $5, $6, $7)
     RETURNING ${COLUMNAS}`,
    [d.creadoPor, d.titulo, d.descripcion, d.categoria, d.materialUrl, d.portadaUrl, d.publicado]
  )
  return r
}

export const actualizar = async (id, d) => {
  const { rows: [r] } = await pool.query(
    `UPDATE recurso_educativo
        SET titulo = $2, descripcion = $3, categoria = $4::categoria_recurso,
            material_url = $5, imagen_portada_url = $6, publicado = $7
      WHERE id_recurso = $1
      RETURNING ${COLUMNAS}`,
    [id, d.titulo, d.descripcion, d.categoria, d.materialUrl, d.portadaUrl, d.publicado]
  )
  return r
}

export const cambiarPublicado = async (id, publicado) => {
  const { rows: [r] } = await pool.query(
    `UPDATE recurso_educativo SET publicado = $2 WHERE id_recurso = $1 RETURNING ${COLUMNAS}`,
    [id, publicado]
  )
  return r
}

export const eliminar = async (id) => {
  const { rows: [r] } = await pool.query(
    `DELETE FROM recurso_educativo WHERE id_recurso = $1
     RETURNING id_recurso, material_url, imagen_portada_url`, [id]
  )
  return r
}

export const sumarVista = async (id) => {
  const { rows: [r] } = await pool.query(
    `UPDATE recurso_educativo SET visualizaciones = visualizaciones + 1
      WHERE id_recurso = $1 AND publicado = true
      RETURNING id_recurso, visualizaciones`, [id]
  )
  return r
}