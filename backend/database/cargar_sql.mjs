import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const archivo = process.argv[2]
const url = process.env.SEED_DATABASE_URL

if (!archivo) {
  console.error('Uso: node database/cargar_sql.mjs <archivo.sql>')
  process.exit(1)
}
if (!url) {
  console.error('Falta la variable SEED_DATABASE_URL (cadena de la branch de prueba).')
  process.exit(1)
}
if (url === process.env.DATABASE_URL) {
  console.error('SEED_DATABASE_URL es igual a DATABASE_URL (producción). Abortado.')
  process.exit(1)
}

const ruta = path.resolve(__dirname, archivo)
let sql = fs.readFileSync(ruta, 'utf8')

// Quita meta-comandos de psql (\restrict, \unrestrict)
sql = sql.split('\n').filter((l) => !l.startsWith('\\')).join('\n')

const client = new pg.Client({
  connectionString: url,
  ssl: { rejectUnauthorized: false },
})

try {
  await client.connect()
  await client.query(sql)
  console.log(`✅ Ejecutado: ${path.basename(ruta)}`)
} catch (err) {
  console.error(`❌ Error en ${path.basename(ruta)}:`, err.message)
  process.exitCode = 1
} finally {
  await client.end()
}
