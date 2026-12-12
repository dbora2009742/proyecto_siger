# SIGER

Sistema de gestión de residuos sólidos de la Municipalidad Provincial de Tambopata. Permite programar rutas de recolección, dar seguimiento a los servicios diarios en un mapa y fiscalizar la operación.

> **Estado:** en desarrollo. El módulo de administración está avanzado y el portal ciudadano aún no está implementado.

## Tecnologías

| Capa | Tecnología |
|------|------------|
| Frontend | React 19, Vite, JavaScript, Tailwind CSS v4, React Router, React Hook Form, Axios |
| Mapas | Leaflet + React-Leaflet |
| Reportes | `xlsx` y `file-saver` (exportar a Excel), `qrcode.react` (códigos QR) |
| Backend | Node.js, Express, Zod (validación) |
| Base de datos | PostgreSQL + PostGIS en Neon, con SQL directo mediante `pg` |
| Autenticación | JWT |

No se usa ORM (no hay Prisma). Las consultas son SQL escrito a mano.

## Arquitectura

```
Project_siger/
├── backend/
│   ├── database/   # esquema SQL, seed DEMO y runner
│   └── src/        # routes, controllers, services, repositories, validators
└── frontend/
    └── src/        # pages (admin, auth, responsable), components, services
```

El backend usa capas `routes → controllers → services → repositories`. La separación está completa en el módulo de **Seguimiento** y es parcial en el resto. Migrar los demás módulos a ese patrón está pendiente.

La base tiene 19 tablas y 16 enums, con geometrías PostGIS (SRID 4326). El esquema está en `backend/database/001_esquema.sql`.

## Roles

- `ADMIN_FISCALIZADOR`: administra rutas, personal, flota, usuarios y seguimiento.
- `RESPONSABLE_RUTA`: ejecuta los servicios diarios asignados a su equipo.

## Estado de los módulos

| Módulo | Estado |
|--------|--------|
| Autenticación y usuarios | Implementado |
| Rutas programadas | Implementado |
| Seguimiento (mapa, alertas, finalización forzada) | Implementado |
| Vista del responsable de ruta | Implementado |
| Otros módulos de administración | En revisión |
| Portal ciudadano | Pendiente |

## Instalación

Requisitos: Node.js y una base PostgreSQL con PostGIS.

1. Clonar el repositorio.
2. Backend: copiar `backend/.env.example` como `backend/.env`, completar tu `DATABASE_URL` y el secreto JWT, y luego ejecutar `npm install` y `npm run dev` dentro de `backend`.
3. Frontend: ejecutar `npm install` y `npm run dev` dentro de `frontend`.

`backend/.env` está en `.gitignore` y nunca debe subirse.

## Datos de prueba

`backend/database/002_datos_prueba.sql` carga datos DEMO (usuarios, vehículos, zona, tachos, equipos y rutas). Cárgalo **solo en una base de pruebas**, con la variable `SEED_DATABASE_URL` apuntando a esa base y ejecutando `node backend/database/cargar_sql.mjs`.

El runner aborta si `SEED_DATABASE_URL` coincide con `DATABASE_URL`, para no tocar la base real.

## Seguridad

- Las credenciales viven solo en `backend/.env`, que no se versiona.
- Las contraseñas se guardan con bcrypt.
- Las entradas se validan con Zod.
- Se usan `helmet` (cabeceras HTTP seguras) y `cors` (control de orígenes).
- La autenticación usa JWT.

