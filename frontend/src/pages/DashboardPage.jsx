import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

export default function DashboardPage() {
  const { email, hasRole } = useAuth()

  return (
    <div className="page">
      <h1>Panel</h1>
      <p className="muted">
        Sesión iniciada como <strong>{email || 'usuario'}</strong>.
      </p>

      <div className="tiles">
        <Link className="tile" to="/productos">
          <h2>Productos</h2>
          <p>Consulta y gestión de productos.</p>
        </Link>
        <Link className="tile" to="/roles">
          <h2>Roles</h2>
          <p>Gestión de roles.</p>
        </Link>
        {hasRole('Admin') && (
          <Link className="tile" to="/usuarios">
            <h2>Usuarios</h2>
            <p>Gestión de usuarios.</p>
          </Link>
        )}
      </div>
    </div>
  )
}
