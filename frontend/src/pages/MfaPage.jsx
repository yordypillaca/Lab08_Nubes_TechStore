import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function MfaPage() {
  const { verifyMfa } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from || '/'

  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await verifyMfa(code)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err.message || 'Código incorrecto')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-wrap">
      <div className="card auth-card">
        <h1>Código MFA</h1>
        <p className="muted">
          Revisa tu correo e ingresa el código de 6 dígitos (válido 5
          minutos, máx. 3 intentos en servidor).
        </p>
        <form onSubmit={handleSubmit} className="stack">
          <label>
            Código
            <input
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="000000"
              required
            />
          </label>
          {error && <p className="error">{error}</p>}
          <button type="submit" className="btn primary" disabled={loading}>
            {loading ? 'Verificando…' : 'Confirmar'}
          </button>
        </form>
      </div>
    </div>
  )
}
