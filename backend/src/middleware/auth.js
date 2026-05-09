const jwt = require('jsonwebtoken')
const config = require('../config')

function requireAuth(req, res, next) {
  const h = req.headers.authorization || ''
  const m = h.match(/^Bearer\s+(.+)$/i)
  if (!m) {
    return res.status(401).json({ message: 'Token requerido' })
  }
  try {
    const payload = jwt.verify(m[1], config.jwtAccessSecret)
    if (payload.typ === 'mfa') {
      return res.status(401).json({ message: 'Usar token de acceso completo' })
    }
    req.user = payload
    next()
  } catch {
    return res.status(401).json({ message: 'Token inválido o expirado' })
  }
}

function signAccessToken(payload) {
  return jwt.sign({ ...payload, typ: 'access' }, config.jwtAccessSecret, {
    expiresIn: config.jwtAccessExpiresIn,
  })
}

function signMfaToken(payload) {
  return jwt.sign({ ...payload, typ: 'mfa' }, config.jwtMfaSecret, {
    expiresIn: config.jwtMfaExpiresIn,
  })
}

function verifyMfaToken(token) {
  return jwt.verify(token, config.jwtMfaSecret)
}

module.exports = {
  requireAuth,
  signAccessToken,
  signMfaToken,
  verifyMfaToken,
}
