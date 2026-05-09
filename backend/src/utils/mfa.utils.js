const nodemailer = require('nodemailer')
const crypto = require('crypto')
const bcrypt = require('bcrypt')
const config = require('../config')

async function sendMail(to, subject, text) {
  const { host, port, user, pass, from } = config.smtp
  if (!host || !user || !pass) {
    console.info('[MFA email no configurado — código en consola]\n', text)
    return
  }
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  })
  try {
    await transporter.sendMail({ from, to, subject, text })
  } catch (e) {
    console.error('[MFA email falló]', e.message || e)
    console.info('[MFA — usa este código si el correo no llegó]\n', text)
  }
}

function randomSixDigits() {
  return String(crypto.randomInt(100000, 1000000))
}

async function hashCode(code) {
  return bcrypt.hash(code, 10)
}

async function verifyCode(code, hash) {
  return bcrypt.compare(code, hash)
}

module.exports = {
  sendMail,
  randomSixDigits,
  hashCode,
  verifyCode,
}
