const express = require('express')
const z = require('zod')
const { pool } = require('../db')
const { requireAuth } = require('../middleware/auth')
const {
  canSelectList,
  canInsert,
  canUpdate,
  canDelete,
} = require('../utils/policy-engine')
const { audit } = require('../middleware/audit')

const router = express.Router()

function userCtx(req) {
  return {
    id: Number(req.user.sub),
    tienda_id: req.user.tienda_id,
    roles: req.user.roles || [],
  }
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const u = userCtx(req)
    const scope = canSelectList(u.roles, u.tienda_id)
    if (scope.none) return res.json([])

    let sql = `SELECT id, nombre, descripcion, precio, stock, categoria, tienda_id, es_premium,
      creado_por, fecha_creacion, fecha_actualizacion FROM productos`
    const params = []
    if (scope.tiendaId != null) {
      sql += ` WHERE tienda_id = $1`
      params.push(scope.tiendaId)
    }
    sql += ` ORDER BY id`
    const r = await pool.query(sql, params)
    res.json(r.rows)
  } catch (e) {
    next(e)
  }
})

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      nombre: z.string().min(1),
      descripcion: z.string().nullable().optional(),
      precio: z.coerce.number().nonnegative(),
      stock: z.coerce.number().int().nonnegative(),
      categoria: z.string().nullable().optional(),
      tienda_id: z.coerce.number().int().positive(),
      es_premium: z.boolean().optional().default(false),
    })
    const body = schema.parse(req.body)
    const u = userCtx(req)
    const check = canInsert(u.roles, body, u.tienda_id)
    if (!check.ok) {
      return res.status(403).json({ message: check.reason })
    }

    const ins = await pool.query(
      `INSERT INTO productos (nombre, descripcion, precio, stock, categoria, tienda_id, es_premium, creado_por)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       RETURNING *`,
      [
        body.nombre,
        body.descripcion ?? null,
        body.precio,
        body.stock,
        body.categoria ?? null,
        body.tienda_id,
        body.es_premium,
        u.id,
      ]
    )
    await audit(req, 'CREATE_PRODUCT', 'productos', ins.rows[0].id, { nombre: body.nombre })
    res.status(201).json(ins.rows[0])
  } catch (e) {
    if (e instanceof z.ZodError) {
      return res.status(400).json({ message: e.issues[0]?.message })
    }
    next(e)
  }
})

router.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const schema = z
      .object({
        nombre: z.string().min(1).optional(),
        descripcion: z.string().nullable().optional(),
        precio: z.coerce.number().nonnegative().optional(),
        stock: z.coerce.number().int().nonnegative().optional(),
        categoria: z.string().nullable().optional(),
        es_premium: z.boolean().optional(),
      })
      .strict()
    const patch = schema.parse(req.body)

    const cur = await pool.query(`SELECT * FROM productos WHERE id = $1`, [id])
    if (!cur.rows.length) {
      return res.status(404).json({ message: 'Producto no encontrado' })
    }
    const product = cur.rows[0]
    const u = userCtx(req)
    const check = canUpdate(u.roles, product, patch, u.tienda_id)
    if (!check.ok) {
      return res.status(403).json({ message: check.reason })
    }

    const fields = []
    const vals = []
    let n = 1
    for (const key of Object.keys(patch)) {
      if (patch[key] === undefined) continue
      fields.push(`${key} = $${n++}`)
      vals.push(patch[key])
    }
    if (!fields.length) {
      return res.status(400).json({ message: 'Nada que actualizar' })
    }
    fields.push(`fecha_actualizacion = now()`)
    vals.push(id)
    const r = await pool.query(
      `UPDATE productos SET ${fields.join(', ')} WHERE id = $${n} RETURNING *`,
      vals
    )
    await audit(req, 'UPDATE_PRODUCT', 'productos', id, patch)
    res.json(r.rows[0])
  } catch (e) {
    if (e instanceof z.ZodError) {
      return res.status(400).json({ message: e.issues[0]?.message })
    }
    next(e)
  }
})

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id)
    const cur = await pool.query(`SELECT * FROM productos WHERE id = $1`, [id])
    if (!cur.rows.length) {
      return res.status(404).json({ message: 'Producto no encontrado' })
    }
    const u = userCtx(req)
    const check = canDelete(u.roles, cur.rows[0], u.tienda_id)
    if (!check.ok) {
      return res.status(403).json({ message: check.reason })
    }
    await pool.query(`DELETE FROM productos WHERE id = $1`, [id])
    await audit(req, 'DELETE_PRODUCT', 'productos', id, {})
    res.status(204).send()
  } catch (e) {
    next(e)
  }
})

module.exports = router
