const API = 'http://localhost:3001/api'
const CORREO = process.env.TEST_CORREO
const PASS = process.env.TEST_PASSWORD

if (!CORREO || !PASS) {
  console.log('Faltan credenciales. Configura TEST_CORREO y TEST_PASSWORD en el entorno.')
  process.exit(1)
}

let token = ''

const llamar = async (titulo, metodo, ruta, cuerpo) => {
  const r = await fetch(API + ruta, {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  })
  const json = await r.json().catch(() => ({}))
  const msg = json.mensaje || json.message || ''
  console.log(`\n${titulo}\n   → HTTP ${r.status} ${msg}`)
  return { status: r.status, json }
}

// 0. Login
const login = await llamar('0. Login de Marco', 'POST', '/auth/login', { correo: CORREO, password: PASS })
token = login.json.token
if (!token) process.exit(1)

// 1. Servicios de hoy
const hoy = await llamar('1. Servicios de hoy (esperado 200)', 'GET', '/servicios/hoy')
const serv = (hoy.json.data || []).find((s) => s.estado === 'PROGRAMADO')
if (!serv) {
  console.log('\nNo hay servicios PROGRAMADOS hoy para Marco. Ejecuta el reinicio (ver guía).')
  process.exit(1)
}
const id = serv.id_servicio
console.log(`   Servicio de prueba: ${id} (${serv.ruta_codigo}, ${serv.turno}, ${serv.subzonas.length} subzonas)`)

// 2. Operar sin iniciar debe fallar
await llamar('2. Subzonas antes de iniciar: cerrar (esperado 409)', 'POST',
  `/servicios/${id}/subzonas/${serv.subzonas[0].id_subzona}/cerrar`, {})

// 3. Iniciar
await llamar('3. Iniciar (esperado 200)', 'POST', `/servicios/${id}/iniciar`,
  { km_inicial: 1000, lat: -12.5933, lng: -69.1891 })

// 4. Ubicación
await llamar('4. Ubicación (esperado 200)', 'POST', `/servicios/${id}/ubicacion`,
  { lat: -12.5934, lng: -69.1892 })

// 5. Subzonas con tachos
const sz = await llamar('5. Subzonas del servicio (esperado 200)', 'GET', `/servicios/${id}/subzonas`)
const subzonas = sz.json.data?.subzonas || []
console.log(`   Pendientes: ${sz.json.data?.pendientes}`)
subzonas.forEach((z) => console.log(`   - ${z.codigo}: ${z.tachos.length} tachos, cierre: ${z.cierre_estado || 'pendiente'}`))

// 6. Finalizar con subzonas pendientes
await llamar('6. Finalizar con subzonas pendientes (esperado 409)', 'POST', `/servicios/${id}/finalizar`,
  { km_final: 1040, galones_combustible: 5 })

// 7. Cerrar la subzona que SÍ tiene tachos, con una novedad
const zConTachos = subzonas.find((z) => z.tachos.length > 0)
const otras = subzonas.filter((z) => z !== zConTachos)
if (!zConTachos) {
  console.log('\nNinguna subzona tiene tachos. Agrega tachos a la ruta para probar la asistencia.')
  process.exit(1)
}
const tachoNovedad = zConTachos.tachos[0]
await llamar(`7. Cerrar ${zConTachos.codigo} con novedad en ${tachoNovedad.codigo} (esperado 200)`, 'POST',
  `/servicios/${id}/subzonas/${zConTachos.id_subzona}/cerrar`,
  {
    tachos: [{
      id_tacho: tachoNovedad.id_tacho,
      vaciado: false,
      estado_fisico: process.env.ESTADO || 'DETERIORADO',
      motivo: 'Tapa rota, no se pudo levantar',
    }],
    observacion: 'Prueba automática',
  })

// 8. Cerrar de nuevo la misma
await llamar('8. Cerrar la misma subzona otra vez (esperado 409)', 'POST',
  `/servicios/${id}/subzonas/${zConTachos.id_subzona}/cerrar`, {})

// 9. Tacho que pertenece a otra subzona
if (otras[0])
  await llamar('9. Tacho de otra subzona (esperado 400)', 'POST',
    `/servicios/${id}/subzonas/${otras[0].id_subzona}/cerrar`,
    { tachos: [{ id_tacho: tachoNovedad.id_tacho }] })

// 10. Omitir sin motivo
if (otras[0])
  await llamar('10. Omitir sin motivo (esperado 400)', 'POST',
    `/servicios/${id}/subzonas/${otras[0].id_subzona}/omitir`, { motivo: 'no' })

// 11. Incidencia
await llamar('11. Crear incidencia (esperado 201)', 'POST', `/servicios/${id}/incidencias`,
  { tipo_incidencia: 'VIA_BLOQUEADA', descripcion: 'Derrumbe en la vía, no se puede pasar', lat: -12.5935, lng: -69.1893 })
await llamar('11b. Incidencia con tipo inválido (esperado 400)', 'POST', `/servicios/${id}/incidencias`,
  { tipo_incidencia: 'INVENTADO', descripcion: 'Prueba de tipo inválido' })
await llamar('11c. Listar incidencias (esperado 200)', 'GET', `/servicios/${id}/incidencias`)

// 12. Omitir las demás con motivo
for (const z of otras)
  await llamar(`12. Omitir ${z.codigo} con motivo (esperado 200)`, 'POST',
    `/servicios/${id}/subzonas/${z.id_subzona}/omitir`, { motivo: 'Vía bloqueada por derrumbe' })

// 13. Finalizar con km menor
await llamar('13. Finalizar con km menor (esperado 400)', 'POST', `/servicios/${id}/finalizar`,
  { km_final: 990, galones_combustible: 5 })

// 14. Finalizar bien
await llamar('14. Finalizar correcto (esperado 200)', 'POST', `/servicios/${id}/finalizar`,
  { km_final: 1040, galones_combustible: 5 })

// 15. Operar tras finalizar
await llamar('15. Incidencia con el servicio finalizado (esperado 409)', 'POST', `/servicios/${id}/incidencias`,
  { tipo_incidencia: 'OTRO', descripcion: 'Ya no debería permitirse' })

// 16. Permisos
await llamar('16. Listado de admin con token de Marco (esperado 403)', 'GET', '/servicios')

console.log('\nListo.')