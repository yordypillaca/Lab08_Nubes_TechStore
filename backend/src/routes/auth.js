const express = require('express')
const bcrypt = require('bcrypt')
const z = require('zod')
const { pool } = require('../db')
const { validatePassword } = require('../utils/password')
const {
  signAccessToken,
  signMfaToken,
  verifyMfaToken,
} = require('../middleware/auth')
const {
  sendMail,
  randomSixDigits,
  hashCode,
  verifyCode,
} = require('../utils/mfa.utils')

const router = express.Router()

async function loadRoleNames(userId) {
  const r = await pool.query(
    `SELECT r.nombre FROM usuario_roles ur
     JOIN roles r ON r.id = ur.rol_id WHERE ur.usuario_id = $1`,
    [userId]
  )
  return r.rows.map((x) => x.nombre)
}

async function isBlocked(email) {
  const r = await pool.query(
    `SELECT bloqueado_hasta FROM login_intentos WHERE email = $1`,
    [email]
  )
  if (!r.rows.length) return null
  const until = r.rows[0].bloqueado_hasta
  if (!until) return null
  return new Date(until) > new Date() ? until : null
}

async function recordFailedLogin(email) {
  const cur = await pool.query(
    `SELECT id, fallos FROM login_intentos WHERE email = $1`,
    [email]
  )
  const fallos = cur.rows.length ? cur.rows[0].fallos + 1 : 1
  let bloqueado_hasta = null
  if (fallos >= 5) {
    bloqueado_hasta = new Date(Date.now() + 15 * 60 * 1000)
  }
  await pool.query(
    `INSERT INTO login_intentos (email, fallos, bloqueado_hasta, actualizado_en)
     VALUES ($1, $2, $3, now())
     ON CONFLICT (email) DO UPDATE SET
       fallos = $2,
       bloqueado_hasta = COALESCE($3, login_intentos.bloqueado_hasta),
       actualizado_en = now()`,
    [email, fallos, bloqueado_hasta]
  )
  return { fallos, bloqueado_hasta }
}

async function clearLoginFailures(email) {
  await pool.query(`DELETE FROM login_intentos WHERE email = $1`, [email])
}

router.post('/register', async (req, res, next) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string(),
      nombre_completo: z.string().min(1),
      tienda_id: z.coerce.number().int().positive(),
    })
    const body = schema.parse(req.body)
    validatePassword(body.password)

    const dup = await pool.query(
      `SELECT 1 FROM usuarios WHERE lower(email) = lower($1)`,
      [body.email]
    )
    if (dup.rows.length) {
      return res.status(409).json({ message: 'Email ya registrado' })
    }

    const password_hash = await bcrypt.hash(body.password, 10)
    const ins = await pool.query(
      `INSERT INTO usuarios (email, password_hash, nombre_completo, tienda_id)
       VALUES ($1,$2,$3,$4) RETURNING id`,
      [body.email, password_hash, body.nombre_completo, body.tienda_id]
    )
    const uid = ins.rows[0].id
    const emp = await pool.query(`SELECT id FROM roles WHERE nombre = 'Empleado'`)
    if (!emp.rows.length) {
      return res.status(500).json({
        message:
          'No existe el rol Empleado. Ejecuta database/schema.sql en la base techstore.',
      })
    }
    await pool.query(
      `INSERT INTO usuario_roles (usuario_id, rol_id, asignado_por) VALUES ($1,$2,$1)`,
      [uid, emp.rows[0].id]
    )
    res.status(201).json({ message: 'Usuario creado' })
  } catch (e) {
    if (e instanceof z.ZodError) {
      return res.status(400).json({ message: e.issues[0]?.message || 'Datos inválidos' })
    }
    next(e)
  }
})

router.post('/login', async (req, res, next) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string(),
    })
    const { email, password } = schema.parse(req.body)

    const blockedUntil = await isBlocked(email)
    if (blockedUntil) {
      return res.status(423).json({
        message: `Cuenta bloqueada temporalmente hasta ${blockedUntil.toISOString()}`,
      })
    }

    const u = await pool.query(
      `SELECT id, email, password_hash, tienda_id, mfa_habilitado, activo FROM usuarios WHERE lower(email) = lower($1)`,
      [email]
    )
    if (!u.rows.length) {
      await recordFailedLogin(email)
      return res.status(401).json({ message: 'Credenciales incorrectas' })
    }
    const user = u.rows[0]
    if (!user.activo) {
      return res.status(403).json({ message: 'Usuario inactivo' })
    }

    const ok = await bcrypt.compare(password, user.password_hash)
    if (!ok) {
      const { fallos } = await recordFailedLogin(email)
      const msg =
        fallos >= 5
          ? 'Demasiados intentos. Cuenta bloqueada 15 minutos.'
          : 'Credenciales incorrectas'
      return res.status(401).json({ message: msg })
    }

    await clearLoginFailures(email)

    const roles = await loadRoleNames(user.id)

    if (!user.mfa_habilitado) {
      const accessToken = signAccessToken({
        sub: String(user.id),
        email: user.email,
        tienda_id: user.tienda_id,
        roles,
      })
      return res.json({ accessToken })
    }

    await pool.query(
      `UPDATE mfa_codigos SET usado = true WHERE usuario_id = $1 AND usado = false`,
      [user.id]
    )

    const code = randomSixDigits()
    const codigo_hash = await hashCode(code)
    const exp = new Date(Date.now() + 5 * 60 * 1000)
    await pool.query(
      `INSERT INTO mfa_codigos (usuario_id, codigo_hash, expira_en, intentos, usado)
       VALUES ($1,$2,$3,0,false)`,
      [user.id, codigo_hash, exp]
    )

    await sendMail(
      user.email,
      'Código TechStore MFA',
      `Tu código de verificación es: ${code}\nVálido 5 minutos.`
    )

    const mfaToken = signMfaToken({
      sub: String(user.id),
      email: user.email,
    })

    res.json({
      mfaRequired: true,
      mfaToken,
    })
  } catch (e) {
    if (e instanceof z.ZodError) {
      return res.status(400).json({ message: e.issues[0]?.message || 'Datos inválidos' })
    }
    next(e)
  }
})

router.post('/mfa/verify', async (req, res, next) => {
  try {
    const schema = z.object({
      code: z.string().regex(/^\d{6}$/, 'Código de 6 dígitos'),
      mfaToken: z.string().optional(),
      mfa_token: z.string().optional(),
    })
    const body = schema.parse(req.body)
    const tokenStr = body.mfaToken || body.mfa_token
    if (!tokenStr) {
      return res.status(400).json({ message: 'mfaToken requerido' })
    }

    let decoded
    try {
      decoded = verifyMfaToken(tokenStr)
    } catch {
      return res.status(401).json({ message: 'Token MFA inválido o expirado' })
    }

    const userId = Number(decoded.sub)
    const row = await pool.query(
      `SELECT id, codigo_hash, intentos, usado, expira_en FROM mfa_codigos
       WHERE usuario_id = $1 AND usado = false ORDER BY id DESC LIMIT 1`,
      [userId]
    )
    if (!row.rows.length) {
      return res.status(400).json({ message: 'No hay código MFA pendiente' })
    }
    const rec = row.rows[0]
    if (new Date(rec.expira_en) < new Date()) {
      return res.status(400).json({ message: 'Código expirado' })
    }
    if (rec.intentos >= 3) {
      return res.status(429).json({ message: 'Máximo de intentos MFA alcanzado' })
    }

    const good = await verifyCode(body.code, rec.codigo_hash)
    if (!good) {
      await pool.query(
        `UPDATE mfa_codigos SET intentos = intentos + 1 WHERE id = $1`,
        [rec.id]
      )
      const tries = rec.intentos + 1
      return res.status(401).json({
        message:
          tries >= 3
            ? 'Máximo de intentos MFA alcanzado'
            : 'Código incorrecto',
      })
    }

    await pool.query(`UPDATE mfa_codigos SET usado = true WHERE id = $1`, [rec.id])

    const u = await pool.query(
      `SELECT id, email, tienda_id FROM usuarios WHERE id = $1`,
      [userId]
    )
    const user = u.rows[0]
    const roles = await loadRoleNames(user.id)
    const accessToken = signAccessToken({
      sub: String(user.id),
      email: user.email,
      tienda_id: user.tienda_id,
      roles,
    })
    res.json({ accessToken })
  } catch (e) {
    if (e instanceof z.ZodError) {
      return res.status(400).json({ message: e.issues[0]?.message || 'Datos inválidos' })
    }
    next(e)
  }
})

module.exports = router
