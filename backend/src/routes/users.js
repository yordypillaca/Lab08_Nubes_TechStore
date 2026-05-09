const express = require('express')
const bcrypt = require('bcrypt')
const z = require('zod')
const { pool } = require('../db')
const { requireAuth } = require('../middleware/auth')
const { requireAdmin } = require('../middleware/rbac')
const { audit } = require('../middleware/audit')
const { validatePassword } = require('../utils/password')

const router = express.Router()

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const schema = z.object({
      email: z.string().email(),
      password: z.string(),
      nombre_completo: z.string().min(1),
      tienda_id: z.coerce.number().int().positive(),
      activo: z.boolean().optional().default(true),
      mfa_habilitado: z.boolean().optional().default(true),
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
      `INSERT INTO usuarios (email, password_hash, nombre_completo, tienda_id, activo, mfa_habilitado)
       VALUES ($1,$2,$3,$4,$5,$6)
       RETURNING id, email, nombre_completo, tienda_id, activo, fecha_creacion`,
      [
        body.email,
        password_hash,
        body.nombre_completo,
        body.tienda_id,
        body.activo,
        body.mfa_habilitado,
      ]
    )
    await audit(req, 'CREATE_USER', 'usuarios', ins.rows[0].id, {
      email: body.email,
      tienda_id: body.tienda_id,
      activo: body.activo,
      mfa_habilitado: body.mfa_habilitado,
    })
    res.status(201).json(ins.rows[0])
  } catch (e) {
    if (e instanceof z.ZodError) {
      return res.status(400).json({ message: e.issues[0]?.message })
    }
    next(e)
  }
})

router.get('/', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const r = await pool.query(
      `SELECT u.id, u.email, u.nombre_completo, u.tienda_id, u.activo, u.fecha_creacion,
        COALESCE(array_agg(r.nombre) FILTER (WHERE r.nombre IS NOT NULL), ARRAY[]::text[]) AS roles
       FROM usuarios u
       LEFT JOIN usuario_roles ur ON ur.usuario_id = u.id
       LEFT JOIN roles r ON r.id = ur.rol_id
       GROUP BY u.id
       ORDER BY u.id`
    )
    res.json(r.rows)
  } catch (e) {
    next(e)
  }
})

router.get('/assignments', requireAuth, requireAdmin, async (_req, res, next) => {
  try {
    const r = await pool.query(
      `SELECT ur.id, ur.usuario_id, ur.rol_id, ur.asignado_por, ur.fecha_asignacion,
        u.email AS usuario_email, ro.nombre AS rol_nombre
       FROM usuario_roles ur
       JOIN usuarios u ON u.id = ur.usuario_id
       JOIN roles ro ON ro.id = ur.rol_id
       ORDER BY ur.id`
    )
    res.json(r.rows)
  } catch (e) {
    next(e)
  }
})

router.patch('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const schema = z.object({
      nombre_completo: z.string().min(1).optional(),
      tienda_id: z.coerce.number().int().positive().optional(),
      activo: z.boolean().optional(),
    })
    const body = schema.parse(req.body)
    const fields = []
    const vals = []
    let n = 1
    if (body.nombre_completo != null) {
      fields.push(`nombre_completo = $${n++}`)
      vals.push(body.nombre_completo)
    }
    if (body.tienda_id != null) {
      fields.push(`tienda_id = $${n++}`)
      vals.push(body.tienda_id)
    }
    if (body.activo != null) {
      fields.push(`activo = $${n++}`)
      vals.push(body.activo)
    }
    if (!fields.length) {
      return res.status(400).json({ message: 'Nada que actualizar' })
    }
    vals.push(id)
    const r = await pool.query(
      `UPDATE usuarios SET ${fields.join(', ')} WHERE id = $${n}
       RETURNING id, email, nombre_completo, tienda_id, activo, fecha_creacion`,
      vals
    )
    if (!r.rows.length) return res.status(404).json({ message: 'Usuario no encontrado' })
    await audit(req, 'UPDATE_USER', 'usuarios', id, body)
    res.json(r.rows[0])
  } catch (e) {
    if (e instanceof z.ZodError) {
      return res.status(400).json({ message: e.issues[0]?.message })
    }
    next(e)
  }
})

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const r = await pool.query(
      `UPDATE usuarios SET activo = false WHERE id = $1 RETURNING id, email`,
      [id]
    )
    if (!r.rows.length) return res.status(404).json({ message: 'Usuario no encontrado' })
    await audit(req, 'DEACTIVATE_USER', 'usuarios', id, {})
    res.status(204).send()
  } catch (e) {
    next(e)
  }
})

router.post('/assign-role', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const schema = z.object({
      usuario_id: z.coerce.number().int().positive(),
      rol_id: z.coerce.number().int().positive(),
    })
    const body = schema.parse(req.body)
    const uid = Number(req.user.sub)
    await pool.query(
      `INSERT INTO usuario_roles (usuario_id, rol_id, asignado_por)
       VALUES ($1,$2,$3)
       ON CONFLICT (usuario_id, rol_id) DO NOTHING`,
      [body.usuario_id, body.rol_id, uid]
    )
    await audit(req, 'ASSIGN_ROLE', 'usuario_roles', `${body.usuario_id}:${body.rol_id}`, body)
    res.status(204).send()
  } catch (e) {
    if (e instanceof z.ZodError) {
      return res.status(400).json({ message: e.issues[0]?.message })
    }
    next(e)
  }
})

module.exports = router
