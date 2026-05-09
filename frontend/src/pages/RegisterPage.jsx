import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { apiFetch } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'

const FALLBACK_TIENDAS = [
  { id: 1, nombre: 'Lima' },
  { id: 2, nombre: 'Arequipa' },
]

function validatePassword(pw) {
  if (pw.length < 8) return 'Mínimo 8 caracteres.'
  if (!/[A-Z]/.test(pw)) return 'Debe incluir al menos una mayúscula.'
  if (!/[0-9]/.test(pw)) return 'Debe incluir al menos un número.'
  if (!/[^A-Za-z0-9]/.test(pw))
    return 'Debe incluir al menos un carácter especial.'
  return null
}

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()

  const [tiendas, setTiendas] = useState(FALLBACK_TIENDAS)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nombre, setNombre] = useState('')
  const [tiendaId, setTiendaId] = useState(1)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const list = await apiFetch('/tiendas')
        if (cancelled) return
        if (Array.isArray(list) && list.length) setTiendas(list)
      } catch {
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const pwHint = useMemo(() => validatePassword(password), [password])

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    const v = validatePassword(password)
    if (v) {
      setError(v)
      return
    }
    setLoading(true)
    try {
      await register({
        email: email.trim(),
        password,
        nombre_completo: nombre.trim(),
        tienda_id: Number(tiendaId),
      })
      setDone(true)
    } catch (err) {
      setError(err.message || 'No se pudo registrar')
    } finally {
      setLoading(false)
    }
  }

  if (done) {
    return (
      <div className="auth-wrap">
        <div className="card auth-card">
          <h1>Cuenta creada</h1>
          <p className="muted">
            Por defecto tendrás rol Empleado. Un administrador puede cambiar tu
            rol en la base o desde Usuarios.
          </p>
          <button
            type="button"
            className="btn primary"
            onClick={() => navigate('/login')}
          >
            Ir al login
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-wrap">
      <div className="card auth-card wide">
        <h1>Registro</h1>
        <form onSubmit={handleSubmit} className="stack">
          <label>
            Nombre completo
            <input
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              required
            />
          </label>
          <label>
            Email (único)
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </label>
          <label>
            Contraseña
            <input
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
          {password && pwHint && (
            <p className="warn small">{pwHint}</p>
          )}
          <label>
            Tienda asignada
            <select
              value={tiendaId}
              onChange={(e) => setTiendaId(Number(e.target.value))}
            >
              {tiendas.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.nombre}
                </option>
              ))}
            </select>
          </label>
          {error && <p className="error">{error}</p>}
          <button type="submit" className="btn primary" disabled={loading}>
            {loading ? 'Creando…' : 'Crear cuenta'}
          </button>
        </form>
        <p className="muted small">
          ¿Ya tienes cuenta? <Link to="/login">Iniciar sesión</Link>
        </p>
      </div>
    </div>
  )
}
