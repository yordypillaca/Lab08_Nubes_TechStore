const z = require('zod')

const passwordSchema = z
  .string()
  .min(8, 'Mínimo 8 caracteres')
  .regex(/[A-Z]/, 'Debe incluir al menos una mayúscula')
  .regex(/[0-9]/, 'Debe incluir al menos un número')
  .regex(/[^A-Za-z0-9]/, 'Debe incluir al menos un carácter especial')

function validatePassword(pw) {
  const r = passwordSchema.safeParse(pw)
  if (!r.success) {
    const msg = r.error.issues[0]?.message || 'Contraseña inválida'
    const err = new Error(msg)
    err.status = 400
    throw err
  }
}

module.exports = { validatePassword }
