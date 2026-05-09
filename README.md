# TechStore - Sistema de Inventario (Seguridad en la Nube)

## Estructura del repositorio

```
Lab08_Nubes/
├── backend/           # API Node.js + Express + PostgreSQL
│   ├── src/
│   │   ├── server.js
│   │   ├── routes/
│   │   ├── middleware/
│   │   └── utils/
│   ├── package.json
│   └── .env.example
├── frontend/          # React + Vite
├── database/
│   └── schema.sql     # Esquema y seeds PostgreSQL
├── docker-compose.yml # PostgreSQL + backend + frontend
├── package.json       # Scripts que delegan a backend / frontend
└── README.md
```

## Requisitos

- Node.js 18+ (recomendado 20+)
- PostgreSQL
- Docker Desktop (opcional, para ejecutar con contenedores)

## Orden recomendado (BD → API → interfaz)

1. **PostgreSQL** en ejecución (servicio Windows `postgresql-x64-…`).
2. **Crear la base y cargar tablas**:

```powershell
psql -U postgres -c "CREATE DATABASE techstore;"
psql -U postgres -d techstore -f "C:\Users\aldai\Lab08_Nubes\database\schema.sql"
```

3. **Variables de entorno del backend** — en la carpeta `backend/`:

```powershell
cd C:\Users\aldai\Lab08_Nubes\backend
copy .env.example .env
```

Edita **`backend/.env`** y define **`DATABASE_URL`** (o `PGPASSWORD`, etc.) según tu instalación.

4. **Terminal 1 — API** (`http://localhost:3000`):

```powershell
cd C:\Users\aldai\Lab08_Nubes\backend
npm install
npm run dev
```

Desde la **raíz** también puedes: `npm run dev` (equivale a `backend`).

5. **Terminal 2 — frontend** (`http://localhost:5173`):

```powershell
cd C:\Users\aldai\Lab08_Nubes\frontend
npm install
npm run dev
```

Abre **http://localhost:5173**. El proxy reenvía `/api` → `http://localhost:3000`.

> Sin SMTP, el código MFA aparece en la consola del **backend**.

### Instalar todo de una vez (raíz del repo)

```powershell
cd C:\Users\aldai\Lab08_Nubes
npm run install:all
```

---

## Ejecutar con Docker (PostgreSQL + API + Frontend)

Requisito: tener Docker Desktop instalado y encendido.

Desde la raíz:

```powershell
cd C:\Users\aldai\Lab08_Nubes
docker compose up -d --build
```

URLs:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3000`

El servicio **backend** carga **`backend/.env`** dentro del contenedor (`env_file`), pero **`DATABASE_URL`** la fija Docker al host `db` (no uses `localhost` ahí para el contenedor). Configura ahí **SMTP_*** (Gmail App Password, etc.) para que el MFA llegue por correo.

Después de cambiar `.env`, recrea el backend:

```powershell
docker compose up -d --build --force-recreate backend
```

Si el correo falla, revisa los logs: `docker compose logs backend -f` (verás el error de Gmail y, como respaldo, el texto con el código MFA).

Apagar contenedores:

```powershell
docker compose down
```

Apagar y borrar la BD (volumen):

```powershell
docker compose down -v
```

---

## Funcionalidades del backend

- Registro + login (contraseña fuerte, bcrypt)
- JWT y bloqueo tras 5 intentos fallidos (15 min)
- MFA por código por email (6 dígitos, 5 min, 3 intentos)
- RBAC (roles, usuarios, asignación)
- ABAC en productos (`backend/src/utils/policy-engine.js`)
- Auditoría (`audit_logs`)

## Bootstrap del primer Admin

El registro asigna rol **Empleado**. Para el primer **Admin**:

```sql
INSERT INTO usuario_roles (usuario_id, rol_id, asignado_por)
SELECT u.id, r.id, u.id
FROM usuarios u, roles r
WHERE u.email='tu@email.com' AND r.nombre='Admin'
ON CONFLICT (usuario_id, rol_id) DO NOTHING;
```

## Endpoints (resumen)

| Área     | Rutas principales |
|----------|-------------------|
| Auth     | `POST /auth/register`, `/auth/login`, `/auth/mfa/verify` |
| Tiendas  | `GET /tiendas` (público) |
| Roles    | `GET/POST/PUT/DELETE /roles` (Admin para mutaciones) |
| Usuarios | `GET /users`, `PATCH /users/:id`, `POST /users/assign-role` (Admin) |
| Productos| `GET/POST/PATCH/DELETE /products` (ABAC) |

## Notas ABAC

- **Admin:** todo  
- **Gerente:** su tienda; no cambia categoría; no elimina premium  
- **Empleado:** su tienda; solo `stock` en update; no premium al crear; no delete  
- **Auditor:** solo lectura  
