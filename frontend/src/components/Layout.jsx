import { Link, NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'

function primaryRole(roles) {
  const list = Array.isArray(roles) ? roles : []
  const order = ['Admin', 'Gerente', 'Empleado', 'Auditor']
  for (const r of order) {
    if (list.some((x) => String(x).toLowerCase() === r.toLowerCase())) return r
  }
  return list[0] || null
}

export function Layout() {
  const { email, roles, logout, hasRole } = useAuth()
  const roleLabel = primaryRole(roles)

  return (
    <div className="layout">
      <header className="topbar">
        <Link to="/" className="brand">
          TechStore
        </Link>
        <nav className="nav">
          <NavLink to="/" end>
            Inicio
          </NavLink>
          <NavLink to="/productos">Productos</NavLink>
          <NavLink to="/roles">Roles</NavLink>
          {hasRole('Admin') && (
            <NavLink to="/usuarios">Usuarios</NavLink>
          )}
        </nav>
        <div className="topbar-user">
          {email && (
            <span className="muted">
              {email}
              {roleLabel ? ` (${roleLabel})` : ''}
            </span>
          )}
          <button type="button" className="btn ghost" onClick={logout}>
            Salir
          </button>
        </div>
      </header>
      <main className="main">
        <Outlet />
      </main>
    </div>
  )
}
