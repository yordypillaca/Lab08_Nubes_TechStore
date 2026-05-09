const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const rateLimit = require('express-rate-limit')

const config = require('./config')
const authRoutes = require('./routes/auth')
const tiendasRoutes = require('./routes/tiendas')
const rolesRoutes = require('./routes/roles')
const usersRoutes = require('./routes/users')
const productsRoutes = require('./routes/products')

const app = express()

app.use(helmet())
app.use(
  cors({
    origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
)
app.use(express.json())

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
})

app.use('/auth', authLimiter, authRoutes)
app.use('/tiendas', tiendasRoutes)
app.use('/roles', rolesRoutes)
app.use('/users', usersRoutes)
app.use('/products', productsRoutes)

app.get('/', (_req, res) => {
  res.json({
    name: 'TechStore API',
    hint: 'No hay página web aquí; usa el frontend en http://localhost:5173',
    health: '/health',
    routes: ['/auth', '/tiendas', '/roles', '/users', '/products'],
  })
})

app.get('/health', (_req, res) => {
  res.json({ ok: true })
})

app.get('/health/db', async (_req, res, next) => {
  try {
    const { pool } = require('./db')
    await pool.query('SELECT 1 AS ok')
    res.json({ ok: true, database: 'connected' })
  } catch (e) {
    next(e)
  }
})

function pgUserMessage(err) {
  const code = err.code
  const hints = {
    '42P01': 'Ejecuta el SQL en database/schema.sql sobre la base techstore (falta la tabla).',
    '3D000': 'La base de datos no existe. Créala: CREATE DATABASE techstore;',
    '28P01': 'Contraseña o usuario de PostgreSQL incorrectos (revisa DATABASE_URL en backend/.env).',
    '23503': 'Dato inválido: tienda o rol inexistente. Vuelve a cargar database/schema.sql (seeds).',
  }
  if (hints[code]) return hints[code]
  if (err.message?.includes('ECONNREFUSED')) {
    return 'PostgreSQL no acepta conexiones (¿servicio iniciado y puerto 5432?).'
  }
  return null
}

app.use((err, _req, res, _next) => {
  console.error(err)
  const status = err.status || 500
  const hint = pgUserMessage(err)
  const payload = {
    message: hint || err.message || 'Error interno del servidor',
  }
  if (config.nodeEnv === 'development') {
    payload.detail = err.detail || undefined
    payload.code = err.code || undefined
  }
  res.status(status).json(payload)
})

app.listen(config.port, () => {
  console.log(`TechStore API escuchando en http://localhost:${config.port}`)
})
