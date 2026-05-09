const fs = require('fs')
const path = require('path')
const parse = require('pg-connection-string').parse

const backendEnv = path.join(__dirname, '..', '.env')
const repoRootEnv = path.join(__dirname, '..', '..', '.env')
if (fs.existsSync(backendEnv)) {
  require('dotenv').config({ path: backendEnv })
} else if (fs.existsSync(repoRootEnv)) {
  require('dotenv').config({ path: repoRootEnv })
} else {
  require('dotenv').config({ path: backendEnv })
}

/**
 * Configuración para node-pg.
 * Nota: internamente `pg` hace `if (config.password)`; si pasas '' lo ignora y usa null → falla SCRAM.
 * Por eso aquí exigimos contraseña no vacía o usamos solo variables PG* con la clave en PGPASSWORD.
 */
function getPgPoolConfig() {
  const url = process.env.DATABASE_URL?.trim()
  if (url) {
    const parsed = parse(url)
    let password = parsed.password
    if (password === undefined || password === null || password === '') {
      password = process.env.PGPASSWORD
    }
    if (password === undefined || password === null || password === '') {
      const err = new Error(
        'Falta la contraseña de PostgreSQL. En DATABASE_URL usa postgres://usuario:CLAVE@host:5432/techstore o define PGPASSWORD en .env'
      )
      err.code = 'PG_PASSWORD_MISSING'
      throw err
    }
    return {
      user: parsed.user,
      host: parsed.host,
      port: parsed.port != null && parsed.port !== '' ? Number(parsed.port) : 5432,
      database: parsed.database,
      password: String(password),
      ssl: parsed.ssl,
    }
  }

  const password = process.env.PGPASSWORD
  if (password !== undefined && password !== null && password !== '') {
    return {
      user: process.env.PGUSER || 'postgres',
      password: String(password),
      host: process.env.PGHOST || 'localhost',
      port: Number(process.env.PGPORT) || 5432,
      database: process.env.PGDATABASE || 'techstore',
    }
  }

  if ((process.env.NODE_ENV || 'development') === 'development') {
    const parsed = parse('postgres://postgres:postgres@localhost:5432/techstore')
    return {
      user: parsed.user,
      host: parsed.host,
      port: parsed.port != null && parsed.port !== '' ? Number(parsed.port) : 5432,
      database: parsed.database,
      password: String(parsed.password || 'postgres'),
      ssl: parsed.ssl,
    }
  }

  const err = new Error(
    'Define DATABASE_URL o PGPASSWORD (y PGUSER/PGHOST/PGDATABASE) en .env'
  )
  err.code = 'PG_PASSWORD_MISSING'
  throw err
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL,
  getPgPoolConfig,
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'dev_access',
  jwtMfaSecret: process.env.JWT_MFA_SECRET || 'dev_mfa',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1h',
  jwtMfaExpiresIn: process.env.JWT_MFA_EXPIRES_IN || '5m',
  smtp: {
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
    from: process.env.SMTP_FROM || 'TechStore <no-reply@local>',
  },
}
