const entero = (v, def) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : def)

export const VALORACION = {
  // SUAVE: guarda siempre y marca si fue verificada. ESTRICTO: rechaza si no lo está.
  modo: process.env.VALORACION_MODO === 'ESTRICTO' ? 'ESTRICTO' : 'SUAVE',
  radioM: entero(process.env.VALORACION_RADIO_M, 150),
  limiteIpHora: entero(process.env.VALORACION_LIMITE_IP_HORA, 60),
  horasEntreValoraciones: 24, // por huella y subzona
  sal: process.env.VALORACION_SAL ?? 'siger-sal-local',
}