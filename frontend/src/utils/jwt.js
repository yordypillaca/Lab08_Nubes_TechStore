export function decodeJwtPayload(token) {
  if (!token || typeof token !== 'string') return {}
  try {
    const part = token.split('.')[1]
    if (!part) return {}
    const json = atob(part.replace(/-/g, '+').replace(/_/g, '/'))
    return JSON.parse(json)
  } catch {
    return {}
  }
}

export function rolesFromPayload(payload) {
  if (!payload || typeof payload !== 'object') return []
  const r = payload.roles ?? payload.role_names ?? payload.rol
  if (Array.isArray(r)) return r.filter(Boolean).map(String)
  if (typeof r === 'string') return [r]
  return []
}
