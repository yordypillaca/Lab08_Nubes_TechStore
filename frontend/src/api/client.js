function baseUrl() {
  const raw = import.meta.env.VITE_API_URL ?? '/api'
  if (!raw || raw === '/') return ''
  return raw.endsWith('/') ? raw.slice(0, -1) : raw
}

export async function apiFetch(path, options = {}) {
  const { token, method = 'GET', body, headers = {} } = options
  const url = `${baseUrl()}${path.startsWith('/') ? path : `/${path}`}`
  const h = { ...headers }
  if (token) h.Authorization = `Bearer ${token}`
  if (body != null && !(body instanceof FormData)) {
    h['Content-Type'] = 'application/json'
  }

  const res = await fetch(url, {
    method,
    headers: h,
    body:
      body != null && !(body instanceof FormData)
        ? JSON.stringify(body)
        : body,
  })

  const text = await res.text()
  let data = null
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }

  if (!res.ok) {
    const msg =
      (data && typeof data === 'object' && (data.message || data.error)) ||
      (typeof data === 'string' ? data : null) ||
      res.statusText ||
      'Error en la solicitud'
    const err = new Error(msg)
    err.status = res.status
    err.body = data
    throw err
  }

  return data
}
