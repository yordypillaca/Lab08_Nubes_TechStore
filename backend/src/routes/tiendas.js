const express = require('express')
const { pool } = require('../db')

const router = express.Router()

router.get('/', async (_req, res, next) => {
  try {
    const r = await pool.query(
      `SELECT id, nombre, fecha_creacion FROM tiendas ORDER BY id`
    )
    res.json(r.rows)
  } catch (e) {
    next(e)
  }
})

module.exports = router
