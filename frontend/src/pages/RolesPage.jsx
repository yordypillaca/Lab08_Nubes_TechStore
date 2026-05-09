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

export default function RolesPage() {
  const { token, hasRole } = useAuth()
  const admin = hasRole('Admin')

  const [roles, setRoles] = useState([])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')

  const load = useCallback(async () => {
    setError('')
    setLoading(true)
    try {
      const res = await apiFetch('/roles', { token })
      const list = asArray(res)
      setRoles(list)
      setPage(1)
    } catch (e) {
      setError(e.message || 'No se pudieron cargar los roles')
      setRoles([])
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    load()
  }, [load])

  async function handleCreate(e) {
    e.preventDefault()
    if (!admin) return
    setError('')
    try {
      await apiFetch('/roles', {
        method: 'POST',
        token,
        body: { nombre: nombre.trim(), descripcion: descripcion.trim() },
      })
      setNombre('')
      setDescripcion('')
      await load()
    } catch (e) {
      setError(e.message || 'No se pudo crear el rol')
    }
  }

  async function handleDelete(id) {
    if (!admin || !window.confirm('¿Eliminar este rol?')) return
    setError('')
    try {
      await apiFetch(`/roles/${id}`, { method: 'DELETE', token })
      await load()
    } catch (e) {
      setError(e.message || 'No se pudo eliminar (¿hay usuarios asignados?)')
    }
  }

  return (
    <div className="page">
      <h1>Roles</h1>

      {loading && <p className="muted">Cargando…</p>}
      {error && <p className="error">{error}</p>}

      {admin && (
        <div className="card section">
          <h2>Nuevo rol</h2>
          <form onSubmit={handleCreate} className="grid-form">
            <label>
              Nombre
              <input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                required
              />
            </label>
            <label className="span-2">
              Descripción
              <input
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
              />
            </label>
            <button type="submit" className="btn primary">
              Crear
            </button>
          </form>
        </div>
      )}

      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Descripción</th>
              <th>Creado</th>
              {admin && <th />}
            </tr>
          </thead>
          <tbody>
            {roles
              .slice((page - 1) * pageSize, (page - 1) * pageSize + pageSize)
              .map((r) => (
              <tr key={r.id}>
                <td>{r.nombre}</td>
                <td>{r.descripcion}</td>
                <td>
                  {r.fecha_creacion
                    ? new Date(r.fecha_creacion).toLocaleString()
                    : '—'}
                </td>
                {admin && (
                  <td>
                    <button
                      type="button"
                      className="btn danger small"
                      onClick={() => handleDelete(r.id)}
                    >
                      Eliminar
                    </button>
                  </td>
                )}
              </tr>
              ))}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        pageSize={pageSize}
        totalItems={roles.length}
        onPageChange={setPage}
        onPageSizeChange={(n) => {
          setPageSize(n)
          setPage(1)
        }}
      />
    </div>
  )
}
