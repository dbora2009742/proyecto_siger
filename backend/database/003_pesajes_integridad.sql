-- 003: integridad de pesajes (aditiva, idempotente)

-- Secuencia para tickets sin colisiones
CREATE SEQUENCE IF NOT EXISTS public.seq_ticket_pesaje START 1;

-- Un ticket no se repite
CREATE UNIQUE INDEX IF NOT EXISTS ux_pesaje_ticket
  ON public.registro_pesaje (nro_ticket);

-- Un servicio solo puede tener un pesaje REGISTRADO (si se anula, se puede volver a pesar)
CREATE UNIQUE INDEX IF NOT EXISTS ux_pesaje_servicio_activo
  ON public.registro_pesaje (id_servicio)
  WHERE estado = 'REGISTRADO';

-- El peso bruto debe superar la tara
ALTER TABLE public.registro_pesaje DROP CONSTRAINT IF EXISTS chk_pesaje_bruto_mayor_tara;
ALTER TABLE public.registro_pesaje
  ADD CONSTRAINT chk_pesaje_bruto_mayor_tara
  CHECK (peso_bruto_kg > tara_kg) NOT VALID;

-- La contingencia exige un motivo
ALTER TABLE public.registro_pesaje DROP CONSTRAINT IF EXISTS chk_pesaje_contingencia_motivo;
ALTER TABLE public.registro_pesaje
  ADD CONSTRAINT chk_pesaje_contingencia_motivo
  CHECK (NOT es_contingencia OR length(btrim(coalesce(motivo_contingencia, ''))) >= 5) NOT VALID;
