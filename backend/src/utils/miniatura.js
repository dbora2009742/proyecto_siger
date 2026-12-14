import dns from 'node:dns/promises'
import net from 'node:net'

const YOUTUBE =
  /(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/i

// Evita que el servidor consulte direcciones internas (SSRF)
const esPrivada = (ip) =>
  net.isIPv4(ip)
    ? /^(10\.|127\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)
    : /^(::1|fc|fd|fe80)/i.test(ip)

const absoluta = (valor, base) => {
  try { return new URL(valor, base).href } catch { return null }
}

const metaImagen = (html, base) => {
  const metas = html.match(/<meta[^>]+>/gi) ?? []
  for (const m of metas) {
    if (!/(property|name)=["'](og:image(:secure_url)?|twitter:image)["']/i.test(m)) continue
    const c = m.match(/content=["']([^"']+)["']/i)
    if (c) return absoluta(c[1].replace(/&amp;/g, '&'), base)
  }
  return null
}

/* Devuelve la URL de una imagen de vista previa, o null si no se puede obtener */
export const obtenerMiniatura = async (enlace) => {
  try {
    const yt = enlace.match(YOUTUBE)
    if (yt) return `https://img.youtube.com/vi/${yt[1]}/hqdefault.jpg`

    const url = new URL(enlace)
    if (!['http:', 'https:'].includes(url.protocol)) return null
    const { address } = await dns.lookup(url.hostname)
    if (esPrivada(address)) return null

    const res = await fetch(url, {
      signal: AbortSignal.timeout(5000),
      redirect: 'follow',
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; SIGERBot/1.0)', Accept: 'text/html' },
    })
    if (!res.ok || !(res.headers.get('content-type') ?? '').includes('text/html')) return null

    const html = (await res.text()).slice(0, 300_000)
    return metaImagen(html, res.url)
  } catch {
    return null // sin miniatura no es un error: se muestra el ícono
  }
}