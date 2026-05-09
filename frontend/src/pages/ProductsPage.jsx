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

const emptyForm = {
  nombre: '',
  descripcion: '',
  precio: '',
  stock: '',
  categoria: '',
  tienda_id: '1',
  es_premium: false,
}

export default function ProductsPage() {
  const { token, hasRole } = useAuth()
  const [items, setItems] = useState([])
  const [tiendas, setTiendas] = useState([])
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(10)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(emptyForm)
  const [editing, setEditing] = useState(null)

  const auditor = hasRole('Auditor')

  const load = useCallback(async () => {
    setError('')
    setLoading(true)
    try {
      const [res, t] = await Promise.all([
        apiFetch('/products', { token }),
        apiFetch('/tiendas', { token }),
      ])
      setItems(asArray(res))
      setTiendas(asArray(t))
      setPage(1)
    } catch (e) {
      setError(e.message || 'No se pudieron cargar productos')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    load()
  }, [load])

  function updateField(key, value) {
    setForm((f) => ({ ...f, [key]: value }))
  }

  async function handleCreate(e) {
    e.preventDefault()
    if (auditor) return
    setError('')
    try {
      await apiFetch('/products', {
        method: 'POST',
        token,
        body: {
          nombre: form.nombre.trim(),
          descripcion: form.descripcion.trim() || null,
          precio: Number(form.precio),
          stock: Number(form.stock),
          categoria: form.categoria.trim() || null,
          tienda_id: Number(form.tienda_id),
          es_premium: !!form.es_premium,
        },
      })
      setForm(emptyForm)
      await load()
    } catch (e) {
      setError(e.message || 'No se pudo crear')
    }
  }

  async function handlePatch(e) {
    e.preventDefault()
    if (!editing || auditor) return
    setError('')
    try {
      const body = {}
      const orig = editing.original || {}
      const origNombre = orig.nombre ?? ''
      const origDesc = orig.descripcion ?? ''
      const origCat = orig.categoria ?? ''
      const origPrecio = orig.precio != null ? Number(orig.precio) : 0
      const origStock = orig.stock != null ? Number(orig.stock) : 0
      const origPremium = !!orig.es_premium

      if (editing.patch.nombre !== origNombre) body.nombre = editing.patch.nombre
      if ((editing.patch.descripcion ?? '') !== origDesc) {
        body.descripcion = editing.patch.descripcion?.trim()
          ? editing.patch.descripcion
          : null
      }
      if (Number(editing.patch.precio) !== origPrecio) {
        body.precio = Number(editing.patch.precio)
      }
      if (Number(editing.patch.stock) !== origStock) {
        body.stock = Number(editing.patch.stock)
      }
      if ((editing.patch.categoria ?? '') !== origCat) {
        body.categoria = editing.patch.categoria?.trim()
          ? editing.patch.categoria
          : null
      }
      if (!!editing.patch.es_premium !== origPremium) {
        body.es_premium = !!editing.patch.es_premium
      }

      await apiFetch(`/products/${editing.id}`, {
        method: 'PATCH',
        token,
        body,
      })
      setEditing(null)
      await load()
    } catch (e) {
      setError(e.message || 'No se pudo actualizar (ABAC)')
    }
  }

  async function handleDelete(id) {
    if (auditor || !window.confirm('¿Eliminar producto?')) return
    setError('')
    try {
      await apiFetch(`/products/${id}`, { method: 'DELETE', token })
      await load()
    } catch (e) {
      setError(e.message || 'No se pudo eliminar (ABAC)')
    }
  }

  function openEdit(row) {
    setEditing({
      id: row.id,
      original: row,
      patch: {
        nombre: row.nombre ?? '',
        descripcion: row.descripcion ?? '',
        precio: row.precio ?? '',
        stock: row.stock ?? '',
        categoria: row.categoria ?? '',
        es_premium: !!row.es_premium,
      },
    })
  }

  return (
    <div className="page">
      <h1>Productos</h1>

      {loading && <p className="muted">Cargando…</p>}
      {error && <p className="error">{error}</p>}

      {!auditor && (
        <div className="card section">
          <h2>Nuevo producto</h2>
          <form onSubmit={handleCreate} className="grid-form products-grid">
            <label>
              Nombre
              <input
                value={form.nombre}
                onChange={(e) => updateField('nombre', e.target.value)}
                required
              />
            </label>
            <label className="span-2">
              Descripción
              <input
                value={form.descripcion}
                onChange={(e) => updateField('descripcion', e.target.value)}
              />
            </label>
            <label>
              Precio
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.precio}
                onChange={(e) => updateField('precio', e.target.value)}
                required
              />
            </label>
            <label>
              Stock
              <input
                type="number"
                min="0"
                value={form.stock}
                onChange={(e) => updateField('stock', e.target.value)}
                required
              />
            </label>
            <label>
              Categoría
              <input
                value={form.categoria}
                onChange={(e) => updateField('categoria', e.target.value)}
              />
            </label>
            <label>
              Tienda
              <select
                value={form.tienda_id}
                onChange={(e) => updateField('tienda_id', e.target.value)}
                required
              >
                {tiendas.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.nombre}
                  </option>
                ))}
              </select>
            </label>
            <label className="checkbox">
              <input
                type="checkbox"
                checked={form.es_premium}
                onChange={(e) => updateField('es_premium', e.target.checked)}
              />
              Premium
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
              <th>Precio</th>
              <th>Stock</th>
              <th>Categoría</th>
              <th>Tienda</th>
              <th>Premium</th>
              {!auditor && <th />}
            </tr>
          </thead>
          <tbody>
            {items
              .slice((page - 1) * pageSize, (page - 1) * pageSize + pageSize)
              .map((p) => (
              <tr key={p.id}>
                <td>{p.nombre}</td>
                <td>{p.precio}</td>
                <td>{p.stock}</td>
                <td>{p.categoria ?? '—'}</td>
                <td>
                  {tiendas.find((t) => Number(t.id) === Number(p.tienda_id))?.nombre ??
                    '—'}
                </td>
                <td>{p.es_premium ? 'Sí' : 'No'}</td>
                {!auditor && (
                  <td className="actions">
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => openEdit(p)}
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      className="btn danger small"
                      onClick={() => handleDelete(p.id)}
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
        totalItems={items.length}
        onPageChange={setPage}
        onPageSizeChange={(n) => {
          setPageSize(n)
          setPage(1)
        }}
      />

      {editing && (
        <div className="modal-backdrop" role="presentation">
          <div className="modal card" role="dialog" aria-modal="true">
            <h2>Editar producto</h2>
            <form onSubmit={handlePatch} className="stack">
              <label>
                Nombre
                <input
                  value={editing.patch.nombre}
                  onChange={(e) =>
                    setEditing((x) => ({
                      ...x,
                      patch: { ...x.patch, nombre: e.target.value },
                    }))
                  }
                />
              </label>
              <label>
                Descripción
                <input
                  value={editing.patch.descripcion}
                  onChange={(e) =>
                    setEditing((x) => ({
                      ...x,
                      patch: { ...x.patch, descripcion: e.target.value },
                    }))
                  }
                />
              </label>
              <label>
                Precio
                <input
                  type="number"
                  step="0.01"
                  value={editing.patch.precio}
                  onChange={(e) =>
                    setEditing((x) => ({
                      ...x,
                      patch: { ...x.patch, precio: e.target.value },
                    }))
                  }
                />
              </label>
              <label>
                Stock
                <input
                  type="number"
                  value={editing.patch.stock}
                  onChange={(e) =>
                    setEditing((x) => ({
                      ...x,
                      patch: { ...x.patch, stock: e.target.value },
                    }))
                  }
                />
              </label>
              <label>
                Categoría
                <input
                  value={editing.patch.categoria}
                  onChange={(e) =>
                    setEditing((x) => ({
                      ...x,
                      patch: { ...x.patch, categoria: e.target.value },
                    }))
                  }
                />
              </label>
              <label className="checkbox">
                <input
                  type="checkbox"
                  checked={!!editing.patch.es_premium}
                  onChange={(e) =>
                    setEditing((x) => ({
                      ...x,
                      patch: { ...x.patch, es_premium: e.target.checked },
                    }))
                  }
                />
                Premium
              </label>
              <div className="row-actions">
                <button type="submit" className="btn primary">
                  Guardar
                </button>
                <button
                  type="button"
                  className="btn ghost"
                  onClick={() => setEditing(null)}
                >
                  Cancelar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
