# SIGER

Sistema de gestión de residuos sólidos de la Municipalidad Provincial de Tambopata. Permite programar rutas de recolección, dar seguimiento a los servicios en un mapa, registrar pesajes e incidencias, fiscalizar la operación y recibir valoraciones ciudadanas mediante códigos QR.

> **Estado:** predespliegue de pruebas con datos ficticios. No es un entorno de producción.

## Tecnologías

| Capa | Tecnología |
|------|------------|
| Frontend | React 19, Vite, JavaScript, Tailwind CSS v4, React Router, React Hook Form, Axios |
| Mapas y QR | Leaflet + React-Leaflet, `qrcode.react`, `html5-qrcode` |
| Reportes | Vista de reporte imprimible (imprimir o guardar como PDF desde el navegador) |
| Backend | Node.js, Express 4, Zod, JWT, bcrypt, Helmet, CORS, Multer |
| Base de datos | PostgreSQL + PostGIS en Neon, con SQL directo mediante `pg` (sin ORM) |
| Imágenes | Cloudinary |

## Arquitectura

```
Project_siger/
├── backend/
│   ├── database/   # scripts SQL 001 a 004 y cargar_sql.mjs
│   ├── scripts/    # simulador de GPS
│   ├── tests/      # script manual de pruebas de API
│   └── src/        # config, routes, controllers, services, repositories, middlewares, validators, utils
└── frontend/
    └── src/        # pages (admin, auth, balanza, publico, responsable), components, services, hooks, utils
```

El backend usa capas `routes → controllers → services → repositories`. La separación está completa en el módulo de **Seguimiento** y es parcial en el resto.

## Roles

- `ADMIN_FISCALIZADOR`: rutas, personal, flota, usuarios, seguimiento, fiscalización y reportes.
- `RESPONSABLE_RUTA`: ejecuta los servicios diarios asignados a su equipo y registra incidencias.
- `OPERADOR_BALANZA`: registra pesajes.
- Ciudadano (sin cuenta): portal público con consulta por QR y valoraciones.

## Instalación

Requisitos: Node.js, npm y una base PostgreSQL con PostGIS.

1. Clonar el repositorio.
2. Backend: copiar `backend/.env.example` como `backend/.env`, completar los valores y ejecutar `npm install` y `npm run dev` dentro de `backend`.
3. Cargar la base de datos con los scripts de `backend/database` en orden numérico (ver más abajo).
4. Frontend: copiar `frontend/.env.example` como `frontend/.env`, completar `VITE_API_URL` y ejecutar `npm install` y `npm run dev` dentro de `frontend`.

Los archivos `.env` están en `.gitignore` y nunca deben subirse.

## Datos de prueba

`backend/database/002_datos_prueba.sql` carga datos ficticios (usuarios, vehículos, zona, tachos, equipos y rutas). Cárgalo **solo en una base de pruebas**, con la variable `SEED_DATABASE_URL` apuntando a esa base, desde la carpeta `backend`:

```
node database/cargar_sql.mjs 001_esquema.sql
node database/cargar_sql.mjs 002_datos_prueba.sql
node database/cargar_sql.mjs 003_pesajes_integridad.sql
node database/cargar_sql.mjs 004_valoracion_ubicacion.sql
```

El script aborta si `SEED_DATABASE_URL` coincide con `DATABASE_URL`, para no tocar la base principal.

## Seguridad

- Las credenciales viven solo en archivos `.env`, que no se versionan.
- Las contraseñas se guardan con bcrypt.
- Las entradas se validan con Zod.
- La autenticación usa JWT, y el acceso a cada módulo depende del rol.
- Se usan `helmet` (cabeceras HTTP seguras) y `cors` (control de orígenes).
- Las valoraciones ciudadanas tienen límites contra envíos repetidos.