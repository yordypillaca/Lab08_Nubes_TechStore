-- TechStore - Inventory Security Lab
-- PostgreSQL schema + minimal seeds

CREATE TABLE IF NOT EXISTS tiendas (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,
  fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS roles (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,
  descripcion TEXT,
  fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  nombre_completo TEXT NOT NULL,
  tienda_id INT REFERENCES tiendas(id),
  mfa_habilitado BOOLEAN NOT NULL DEFAULT true,
  mfa_secret TEXT,
  activo BOOLEAN NOT NULL DEFAULT true,
  fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS usuario_roles (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  rol_id INT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  asignado_por INT REFERENCES usuarios(id),
  fecha_asignacion TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(usuario_id, rol_id)
);

CREATE TABLE IF NOT EXISTS productos (
  id SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  descripcion TEXT,
  precio NUMERIC(12,2) NOT NULL DEFAULT 0,
  stock INT NOT NULL DEFAULT 0,
  categoria TEXT,
  tienda_id INT NOT NULL REFERENCES tiendas(id),
  es_premium BOOLEAN NOT NULL DEFAULT false,
  creado_por INT REFERENCES usuarios(id),
  fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT now(),
  fecha_actualizacion TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS mfa_codigos (
  id SERIAL PRIMARY KEY,
  usuario_id INT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  codigo_hash TEXT NOT NULL,
  expira_en TIMESTAMPTZ NOT NULL,
  intentos INT NOT NULL DEFAULT 0,
  usado BOOLEAN NOT NULL DEFAULT false,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS login_intentos (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  fallos INT NOT NULL DEFAULT 0,
  bloqueado_hasta TIMESTAMPTZ,
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  usuario_id INT REFERENCES usuarios(id),
  accion TEXT NOT NULL,
  recurso TEXT,
  recurso_id TEXT,
  metadata JSONB,
  ip TEXT,
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Seeds
INSERT INTO tiendas (nombre) VALUES ('Lima') ON CONFLICT (nombre) DO NOTHING;
INSERT INTO tiendas (nombre) VALUES ('Arequipa') ON CONFLICT (nombre) DO NOTHING;

INSERT INTO roles (nombre, descripcion) VALUES
 ('Admin', 'Administrador del sistema'),
 ('Gerente', 'Gerente de tienda'),
 ('Empleado', 'Empleado de ventas'),
 ('Auditor', 'Auditor (solo lectura)')
ON CONFLICT (nombre) DO NOTHING;
