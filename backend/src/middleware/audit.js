const { pool } = require('../db')

async function audit(req, accion, recurso, recursoId, metadata = {}) {
  const uid = req.user?.sub ? Number(req.user.sub) : null
  const ip = req.ip || req.connection?.remoteAddress
  await pool.query(
    `INSERT INTO audit_logs (usuario_id, accion, recurso, recurso_id, metadata, ip)
     VALUES ($1, $2, $3, $4, $5::jsonb, $6)`,
    [
      uid,
      accion,
      recurso,
      recursoId != null ? String(recursoId) : null,
      JSON.stringify(metadata),
      ip,
    ]
  )
}

module.exports = { audit }
