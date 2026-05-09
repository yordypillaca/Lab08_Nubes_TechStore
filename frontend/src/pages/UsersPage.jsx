import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
import { Pagination } from '../components/Pagination.jsx'

function asArray(res) {
  if (Array.isArray(res)) return res
  if (res?.data && Array.isArray(res.data)) return res.data
  if (res?.rows && Array.isArray(res.rows)) return res.rows
  return []
}

export default function UsersPage() {
  const { token } = useAuth()
  const [users, setUsers] = useState([])
  const [roles, setRoles] = useState([])
  const [tiendas, setTiendas] = useState([])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const [assignUserId, setAssignUserId] = useState('')
  const [assignRolId, setAssignRolId] = useState('')

  const load = useCallback(async () => {
    setError('')
    setLoading(true)
    try {
      const [u, r, t] = await Promise.all([
        apiFetch('/users', { token }),
        apiFetch('/roles', { token }),
        apiFetch('/tiendas', { token }),
      ])
      setUsers(asArray(u))
      setRoles(asArray(r))
      setTiendas(asArray(t))
      setPage(1)
    } catch (e) {
      setError(e.message || 'Sin permiso o error al cargar usuarios')
      setUsers([])
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    load()
  }, [load])

  async function handleAssign(e) {
    e.preventDefault()
    setError('')
    try {
      await apiFetch('/users/assign-role', {
        method: 'POST',
        token,
        body: {
          usuario_id: Number(assignUserId),
          rol_id: Number(assignRolId),
        },
      })
      setAssignUserId('')
      setAssignRolId('')
      await load()
    } catch (e) {
      setError(e.message || 'No se pudo asignar el rol')
    }
  }

  return (
    <div className="page">
      <h1>Usuarios</h1>

      {loading && <p className="muted">Cargando…</p>}
      {error && <p className="error">{error}</p>}

      <div className="card section">
        <h2>Asignar rol</h2>
        <form onSubmit={handleAssign} className="grid-form">
          <label>
            Usuario
            <select
              value={assignUserId}
              onChange={(e) => setAssignUserId(e.target.value)}
              required
            >
              <option value="">—</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.email}
                </option>
              ))}
            </select>
          </label>
          <label>
            Rol
            <select
              value={assignRolId}
              onChange={(e) => setAssignRolId(e.target.value)}
              required
            >
              <option value="">—</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.nombre}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn primary">
            Asignar
          </button>
        </form>
      </div>

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Nombre</th>
              <th>Tienda</th>
              <th>Activo</th>
            </tr>
          </thead>
          <tbody>
            {users
              .slice((page - 1) * pageSize, (page - 1) * pageSize + pageSize)
              .map((u) => (
              <tr key={u.id}>
                <td>{u.email}</td>
                <td>{u.nombre_completo}</td>
                <td>
                  {tiendas.find((t) => Number(t.id) === Number(u.tienda_id))?.nombre ??
                    '—'}
                </td>
                <td>{u.activo ? 'Sí' : 'No'}</td>
              </tr>
              ))}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        pageSize={pageSize}
        totalItems={users.length}
        onPageChange={setPage}
        onPageSizeChange={(n) => {
          setPageSize(n)
          setPage(1)
        }}
      />
    </div>
  )
}
