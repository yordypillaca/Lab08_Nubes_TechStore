import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'
import { apiFetch } from '../api/client.js'
import { decodeJwtPayload, rolesFromPayload } from '../utils/jwt.js'

const STORAGE_TOKEN = 'techstore_access_token'
const STORAGE_MFA = 'techstore_mfa_token'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    typeof sessionStorage !== 'undefined'
      ? sessionStorage.getItem(STORAGE_TOKEN)
      : null
  )

  const payload = useMemo(() => decodeJwtPayload(token), [token])
  const roles = useMemo(() => rolesFromPayload(payload), [payload])
  const email =
    payload.email ?? payload.sub ?? payload.correo ?? null

  const setSession = useCallback((accessToken) => {
    if (accessToken) {
      sessionStorage.setItem(STORAGE_TOKEN, accessToken)
      setToken(accessToken)
    } else {
      sessionStorage.removeItem(STORAGE_TOKEN)
      setToken(null)
    }
  }, [])

  const logout = useCallback(() => {
    sessionStorage.removeItem(STORAGE_TOKEN)
    sessionStorage.removeItem(STORAGE_MFA)
    setToken(null)
  }, [])

  const login = useCallback(async (emailInput, password) => {
    const data = await apiFetch('/auth/login', {
      method: 'POST',
      body: { email: emailInput, password },
    })

    const access =
      data.accessToken ?? data.token ?? data.access_token ?? null
    if (access) {
      setSession(access)
      return { ok: true, step: 'done' }
    }

    const needsMfa =
      data.mfaRequired === true ||
      data.step === 'mfa' ||
      data.requiresMfa === true ||
      !!(data.mfaToken || data.mfa_token || data.tempToken)

    if (needsMfa) {
      const mfaToken =
        data.mfaToken ?? data.mfa_token ?? data.tempToken ?? ''
      if (mfaToken) sessionStorage.setItem(STORAGE_MFA, mfaToken)
      return {
        ok: true,
        step: 'mfa',
        mfaToken,
        email: emailInput,
      }
    }

    return { ok: false, step: 'unknown', raw: data }
  }, [setSession])

  const verifyMfa = useCallback(
    async (code, mfaTokenOverride) => {
      const mfaToken =
        mfaTokenOverride ?? sessionStorage.getItem(STORAGE_MFA) ?? ''
      const data = await apiFetch('/auth/mfa/verify', {
        method: 'POST',
        body: {
          code: String(code).trim(),
          mfaToken,
          mfa_token: mfaToken,
        },
      })
      const access =
        data.accessToken ?? data.token ?? data.access_token ?? null
      if (!access) {
        throw new Error('Respuesta MFA sin token de acceso')
      }
      sessionStorage.removeItem(STORAGE_MFA)
      setSession(access)
      return access
    },
    [setSession]
  )

  const register = useCallback(async (body) => {
    await apiFetch('/auth/register', {
      method: 'POST',
      body,
    })
  }, [])

  const hasRole = useCallback(
    (name) => roles.some((r) => r.toLowerCase() === name.toLowerCase()),
    [roles]
  )

  const value = useMemo(
    () => ({
      token,
      payload,
      roles,
      email,
      isAuthenticated: !!token,
      setSession,
      login,
      logout,
      register,
      verifyMfa,
      hasRole,
    }),
    [
      token,
      payload,
      roles,
      email,
      setSession,
      login,
      logout,
      register,
      verifyMfa,
      hasRole,
    ]
  )

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}
