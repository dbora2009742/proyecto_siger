-- 004: ubicación en valoraciones ciudadanas (aditiva, idempotente)
-- Documenta cambios que ya existen en la base.

CREATE EXTENSION IF NOT EXISTS postgis;

ALTER TABLE public.valoracion_ciudadana
  ADD COLUMN IF NOT EXISTS id_servicio integer,
  ADD COLUMN IF NOT EXISTS ubicacion geometry(Point, 4326),
  ADD COLUMN IF NOT EXISTS distancia_m integer,
  ADD COLUMN IF NOT EXISTS ubicacion_verificada boolean NOT NULL DEFAULT false;
