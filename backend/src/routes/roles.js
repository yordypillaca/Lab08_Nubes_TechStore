const express = require('express')
const z = require('zod')
const { pool } = require('../db')
const { requireAuth } = require('../middleware/auth')
const { requireAdmin } = require('../middleware/rbac')
const { audit } = require('../middleware/audit')

const router = express.Router()

router.get('/', requireAuth, async (_req, res, next) => {
  try {
    const r = await pool.query(
      `SELECT id, nombre, descripcion, fecha_creacion FROM roles ORDER BY id`
    )
    res.json(r.rows)
  } catch (e) {
    next(e)
  }
})

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const schema = z.object({
      nombre: z.string().min(1),
      descripcion: z.string().optional(),
    })
    const body = schema.parse(req.body)
    const ins = await pool.query(
      `INSERT INTO roles (nombre, descripcion) VALUES ($1,$2) RETURNING *`,
      [body.nombre, body.descripcion ?? null]
    )
    await audit(req, 'CREATE_ROLE', 'roles', ins.rows[0].id, {
      nombre: body.nombre,
      descripcion: body.descripcion ?? null,
    })
    res.status(201).json(ins.rows[0])
  } catch (e) {
    if (e instanceof z.ZodError) {
      return res.status(400).json({ message: e.issues[0]?.message })
    }
    if (e.code === '23505') {
      return res.status(409).json({ message: 'Nombre de rol duplicado' })
    }
    next(e)
  }
})

router.put('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const schema = z.object({
      nombre: z.string().min(1).optional(),
      descripcion: z.string().optional(),
    })
    const body = schema.parse(req.body)
    const fields = []
    const vals = []
    let n = 1
    if (body.nombre != null) {
      fields.push(`nombre = $${n++}`)
      vals.push(body.nombre)
    }
    if (body.descripcion !== undefined) {
      fields.push(`descripcion = $${n++}`)
      vals.push(body.descripcion)
    }
    if (!fields.length) {
      return res.status(400).json({ message: 'Nada que actualizar' })
    }
    vals.push(id)
    const r = await pool.query(
      `UPDATE roles SET ${fields.join(', ')} WHERE id = $${n} RETURNING *`,
      vals
    )
    if (!r.rows.length) return res.status(404).json({ message: 'Rol no encontrado' })
    await audit(req, 'UPDATE_ROLE', 'roles', id, body)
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
    const c = await pool.query(
      `SELECT COUNT(*)::int AS n FROM usuario_roles WHERE rol_id = $1`,
      [id]
    )
    if (c.rows[0].n > 0) {
      return res.status(400).json({
        message: 'No se puede eliminar: hay usuarios con este rol',
      })
    }
    const r = await pool.query(`DELETE FROM roles WHERE id = $1 RETURNING id`, [id])
    if (!r.rows.length) return res.status(404).json({ message: 'Rol no encontrado' })
    await audit(req, 'DELETE_ROLE', 'roles', id, {})
    res.status(204).send()
  } catch (e) {
    next(e)
  }
})

module.exports = router
