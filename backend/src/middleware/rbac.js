const { hasRole } = require('../utils/policy-engine')

function requireAdmin(req, res, next) {
  const roles = req.user?.roles || []
  if (!hasRole(roles, 'Admin')) {
    return res.status(403).json({
      message: 'No tienes permisos de Administrador',
    })
  }
  next()
}

module.exports = { requireAdmin }
