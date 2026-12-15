import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode'
import { CameraOff, ImageUp } from 'lucide-react'

// Acepta una URL completa o solo el UUID
const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i

export default function EscanearPage() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [estado, setEstado] = useState('Iniciando cámara…')
  const yaLeido = useRef(false)
  const inputRef = useRef(null)

  const procesar = (texto) => {
    if (yaLeido.current) return
    const m = texto.match(UUID_RE)
    if (!m) {
      setAviso('Ese código QR no pertenece a un punto de residuos de SIGER.')
      return
    }
    yaLeido.current = true
    navigate(`/valorar/${m[0]}`)
  }

  useEffect(() => {
    let cancelado = false
    const scanner = new Html5Qrcode('lector-qr', {
      formatsToSupport: [Html5QrcodeSupportedFormats.QR_CODE],
      experimentalFeatures: { useBarCodeDetectorIfSupported: true },
      verbose: false,
    })

    // El retraso evita el doble montaje de StrictMode (start/stop cruzados)
    const timer = setTimeout(() => {
      if (cancelado) return
      scanner
        .start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: (w, h) => {
              const lado = Math.floor(Math.min(w, h) * 0.7)
              return { width: lado, height: lado }
            },
          },
          (texto) => procesar(texto),
          () => {} // fotogramas sin QR: se ignoran
        )
        .then(() => {
          if (cancelado) scanner.stop().catch(() => {})
          else setEstado('Cámara activa. Acerca el QR y mantenlo quieto.')
        })
        .catch(() =>
          !cancelado &&
          setError('No pudimos abrir la cámara. Revisa el permiso del navegador, o sube una foto del QR.')
        )
    }, 250)

    return () => {
      cancelado = true
      clearTimeout(timer)
      try {
        scanner.stop().then(() => scanner.clear()).catch(() => {})
      } catch {
        /* la cámara no había iniciado */
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* Alternativa: leer el QR desde una foto o captura */
  const alElegirArchivo = async (e) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    setAviso('')
    try {
      const lector = new Html5Qrcode('lector-archivo')
      const texto = await lector.scanFile(archivo, false)
      procesar(texto)
    } catch {
      setAviso('No encontramos un código QR en esa imagen. Prueba con una foto más cercana y nítida.')
    }
  }

  return (
    <div className="max-w-md mx-auto px-4 py-6 space-y-4">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-800">Escanear código QR</h1>
        <p className="text-sm text-slate-500">
          Apunta la cámara al QR del punto de residuos de tu zona.
        </p>
      </div>

      {error ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
          <CameraOff size={32} className="mx-auto text-amber-500" />
          <p className="mt-3 text-sm text-slate-600">{error}</p>
        </div>
      ) : (
        <>
          <div id="lector-qr" className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-black min-h-[280px]" />
          <p className="text-xs text-slate-500 text-center">{estado}</p>
        </>
      )}

      {aviso && (
        <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
          {aviso}
        </p>
      )}

      <input ref={inputRef} type="file" accept="image/*" onChange={alElegirArchivo} className="hidden" />
      <div id="lector-archivo" className="hidden" />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="w-full inline-flex items-center justify-center gap-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold py-3 rounded-xl"
      >
        <ImageUp size={18} /> Subir foto del QR
      </button>

      <Link to="/" className="inline-block text-sm font-semibold text-emerald-700">
        Volver al inicio
      </Link>
    </div>
  )
}