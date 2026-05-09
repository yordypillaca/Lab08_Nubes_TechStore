const { Pool } = require('pg')
const config = require('./config')

let poolConfig
try {
  poolConfig = config.getPgPoolConfig()
} catch (e) {
  console.error(e.message)
  throw e
}

const pool = new Pool(poolConfig)

module.exports = { pool }
