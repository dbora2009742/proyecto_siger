-- =====================================================================
-- SIGER - Datos de prueba (DEMO)
-- Contraseña de los usuarios demo: Siger2026!
-- =====================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO usuario (nombres_apellidos, dni, correo, telefono, password_hash, rol)
VALUES
  ('Admin Demo Fiscalizador', '90000001', 'admin.demo@siger.test', '900000001', crypt('Siger2026!', gen_salt('bf', 10)), 'ADMIN_FISCALIZADOR'),
  ('Responsable Demo Uno',    '90000002', 'resp1.demo@siger.test', '900000002', crypt('Siger2026!', gen_salt('bf', 10)), 'RESPONSABLE_RUTA'),
  ('Responsable Demo Dos',    '90000003', 'resp2.demo@siger.test', '900000003', crypt('Siger2026!', gen_salt('bf', 10)), 'RESPONSABLE_RUTA')
ON CONFLICT (correo) DO NOTHING;

INSERT INTO personal_operativo (dni, nombres_apellidos, tipo, telefono)
VALUES
  ('90000011', 'Conductor Demo Uno',    'CONDUCTOR',  '900000011'),
  ('90000012', 'Conductor Demo Dos',    'CONDUCTOR',  '900000012'),
  ('90000021', 'Recolector Demo Uno',   'RECOLECTOR', '900000021'),
  ('90000022', 'Recolector Demo Dos',   'RECOLECTOR', '900000022'),
  ('90000023', 'Recolector Demo Tres',  'RECOLECTOR', '900000023'),
  ('90000024', 'Recolector Demo Cuatro','RECOLECTOR', '900000024')
ON CONFLICT (dni) DO NOTHING;

INSERT INTO vehiculo (placa, codigo_interno, tipo_vehiculo, capacidad_m3, tara_kg, kilometraje_actual)
VALUES
  ('DEM-001', 'V-DEMO-01', 'Compactador', 15.00, 9000, 12000),
  ('DEM-002', 'V-DEMO-02', 'Compactador', 12.00, 8500, 8000)
ON CONFLICT (placa) DO NOTHING;

INSERT INTO zona_macro (codigo, nombre, descripcion, geometria_poligono)
VALUES (
  'ZM-DEMO-01', 'Zona Centro Demo', 'Zona de prueba',
  ST_GeomFromText('POLYGON((-69.200 -12.600, -69.180 -12.600, -69.180 -12.580, -69.200 -12.580, -69.200 -12.600))', 4326)
)
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO subzona (id_zona_macro, codigo, nombre, geometria_poligono)
SELECT z.id_zona_macro, v.codigo, v.nombre, ST_GeomFromText(v.wkt, 4326)
FROM (VALUES
  ('SZ-DEMO-01', 'Subzona Demo 1', 'POLYGON((-69.200 -12.600, -69.190 -12.600, -69.190 -12.590, -69.200 -12.590, -69.200 -12.600))'),
  ('SZ-DEMO-02', 'Subzona Demo 2', 'POLYGON((-69.190 -12.600, -69.180 -12.600, -69.180 -12.590, -69.190 -12.590, -69.190 -12.600))'),
  ('SZ-DEMO-03', 'Subzona Demo 3', 'POLYGON((-69.200 -12.590, -69.190 -12.590, -69.190 -12.580, -69.200 -12.580, -69.200 -12.590))')
) AS v(codigo, nombre, wkt)
CROSS JOIN zona_macro z
WHERE z.codigo = 'ZM-DEMO-01'
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO tacho (id_subzona, codigo_qr, codigo_visible, tipo_tacho, capacidad_litros,
                   estado_fisico, ubicacion_punto, direccion_referencia)
SELECT s.id_subzona, gen_random_uuid(), v.cod, v.tipo::tipo_tacho, v.cap,
       v.estado::estado_fisico_tacho,
       ST_SetSRID(ST_MakePoint(v.lon, v.lat), 4326), v.ref
FROM (VALUES
  ('SZ-DEMO-01', 'TD-001', 'GENERAL',    120, 'BUENO',       -69.1950::float8, -12.5950::float8, 'Jr. Demo 101'),
  ('SZ-DEMO-01', 'TD-002', 'ORGANICO',   120, 'DETERIORADO', -69.1930::float8, -12.5930::float8, 'Jr. Demo 102'),
  ('SZ-DEMO-02', 'TD-003', 'GENERAL',    120, 'BUENO',       -69.1850::float8, -12.5950::float8, 'Av. Demo 201'),
  ('SZ-DEMO-02', 'TD-004', 'RECICLABLE', 240, 'BUENO',       -69.1830::float8, -12.5930::float8, 'Av. Demo 202'),
  ('SZ-DEMO-03', 'TD-005', 'GENERAL',    120, 'BUENO',       -69.1950::float8, -12.5850::float8, 'Jr. Demo 301'),
  ('SZ-DEMO-03', 'TD-006', 'INORGANICO', 240, 'BUENO',       -69.1930::float8, -12.5830::float8, 'Jr. Demo 302')
) AS v(sz, cod, tipo, cap, estado, lon, lat, ref)
JOIN subzona s ON s.codigo = v.sz
ON CONFLICT (codigo_visible) DO NOTHING;

INSERT INTO equipo_trabajo (id_vehiculo, id_responsable, id_conductor, nombre)
SELECT ve.id_vehiculo, u.id_usuario, p.id_personal, v.nombre
FROM (VALUES
  ('Equipo Demo Alfa', 'DEM-001', 'resp1.demo@siger.test', '90000011'),
  ('Equipo Demo Beta', 'DEM-002', 'resp2.demo@siger.test', '90000012')
) AS v(nombre, placa, correo, dni_conductor)
JOIN vehiculo ve ON ve.placa = v.placa
JOIN usuario u ON u.correo = v.correo
JOIN personal_operativo p ON p.dni = v.dni_conductor
WHERE NOT EXISTS (SELECT 1 FROM equipo_trabajo e WHERE e.nombre = v.nombre);

INSERT INTO equipo_recolector (id_equipo, id_personal)
SELECT e.id_equipo, p.id_personal
FROM (VALUES
  ('Equipo Demo Alfa', '90000021'),
  ('Equipo Demo Alfa', '90000022'),
  ('Equipo Demo Beta', '90000023'),
  ('Equipo Demo Beta', '90000024')
) AS v(equipo, dni)
JOIN equipo_trabajo e ON e.nombre = v.equipo
JOIN personal_operativo p ON p.dni = v.dni
ON CONFLICT DO NOTHING;

INSERT INTO ruta_programada (id_equipo, creado_por, codigo, nombre, turno, dias_semana)
SELECT e.id_equipo, a.id_usuario, v.codigo, v.nombre, v.turno::turno_servicio, v.dias
FROM (VALUES
  ('RUT-DEMO-01', 'Ruta Demo Mañana', 'Equipo Demo Alfa', 'MAÑANA', 'LUN,MIE,VIE'),
  ('RUT-DEMO-02', 'Ruta Demo Tarde',  'Equipo Demo Beta', 'TARDE',  'MAR,JUE,SAB')
) AS v(codigo, nombre, equipo, turno, dias)
JOIN equipo_trabajo e ON e.nombre = v.equipo
CROSS JOIN (SELECT id_usuario FROM usuario WHERE correo = 'admin.demo@siger.test') a
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO ruta_subzona (id_ruta, id_subzona, orden_secuencia)
SELECT r.id_ruta, s.id_subzona, v.orden
FROM (VALUES
  ('RUT-DEMO-01', 'SZ-DEMO-01', 1),
  ('RUT-DEMO-01', 'SZ-DEMO-02', 2),
  ('RUT-DEMO-02', 'SZ-DEMO-03', 1)
) AS v(ruta, subzona, orden)
JOIN ruta_programada r ON r.codigo = v.ruta
JOIN subzona s ON s.codigo = v.subzona
ON CONFLICT DO NOTHING;
