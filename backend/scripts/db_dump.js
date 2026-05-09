const { pool } = require('../src/db')

async function main() {
  const users = await pool.query(
    `select u.id,u.email,u.tienda_id,
            array_remove(array_agg(r.nombre), NULL) as roles
       from usuarios u
       left join usuario_roles ur on ur.usuario_id=u.id
       left join roles r on r.id=ur.rol_id
      group by u.id
      order by u.id`
  )
  console.log('USUARIOS')
  console.table(users.rows)

  const products = await pool.query(
    `select id,nombre,tienda_id,es_premium,precio,categoria
       from productos
      order by id`
  )
  console.log('PRODUCTOS')
  console.table(products.rows)
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })

