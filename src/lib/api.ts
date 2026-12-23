import axios from 'axios'

const rawApiBase = import.meta.env.VITE_API_BASE_URL
export const API_BASE_URL =
  rawApiBase === '__SAME_ORIGIN__' ? '' : rawApiBase || 'http://127.0.0.1:8000'
export const LANDING_PAGE_URL = import.meta.env.VITE_LANDING_PAGE_URL || 'http://localhost:3000'

export function isSuperAdminHost(): boolean {
  if (typeof window === 'undefined') return false
  return window.location.hostname.toLowerCase() === 'app.kioshub.my.id'
}

export function getSubdomainTenantSlug(): string | undefined {
  if (typeof window === 'undefined') return undefined
  const host = window.location.hostname.toLowerCase()
  if (!host.endsWith('.kioshub.my.id')) return undefined
  const sub = host.slice(0, -'.kioshub.my.id'.length)
  if (!sub || sub.includes('.') || sub === 'app' || sub === 'www' || sub === 'api') {
    return undefined
  }
  return sub
}

export function resolveBackendUrl(path: string | null | undefined): string {
  if (!path) return ''
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  return `${API_BASE_URL}${path}`
}

export const api = axios.create({
  baseURL: `${API_BASE_URL}/api/v1`,
  timeout: 15000,
})

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('kioshub_access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

let refreshPromise: Promise<string | null> | null = null

async function tryRefreshToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem('kioshub_refresh_token')
  if (!refreshToken) return null
  try {
    const res = await axios.post(`${API_BASE_URL}/api/v1/auth/refresh`, {
      refresh_token: refreshToken,
    })
    const { access_token, refresh_token } = res.data
    localStorage.setItem('kioshub_access_token', access_token)
    localStorage.setItem('kioshub_refresh_token', refresh_token)
    return access_token
  } catch {
    localStorage.removeItem('kioshub_access_token')
    localStorage.removeItem('kioshub_refresh_token')
    return null
  }
}

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config
    if (error.response?.status === 401 && !original?._retry && !String(original?.url).includes('/auth/login')) {
      original._retry = true
      if (!refreshPromise) {
        refreshPromise = tryRefreshToken().finally(() => {
          refreshPromise = null
        })
      }
      const newToken = await refreshPromise
      if (newToken) {
        original.headers.Authorization = `Bearer ${newToken}`
        return api(original)
      }
    }
    return Promise.reject(error)
  },
)

export function extractApiError(err: unknown, fallback = 'Terjadi kesalahan pada server.'): {
  code?: string
  message: string
} {
  if (axios.isAxiosError(err)) {
    const detail = err.response?.data?.detail
    if (Array.isArray(detail)) {
      const joined = detail
        .map((item) => {
          const field = Array.isArray(item.loc) ? item.loc[item.loc.length - 1] : ''
          return field ? `${field}: ${item.msg}` : String(item.msg || '')
        })
        .filter(Boolean)
        .join('; ')
      if (joined) {
        return { code: 'VALIDATION_ERROR', message: joined }
      }
    }
    if (detail && typeof detail === 'object') {
      return {
        code: detail.code,
        message: detail.message || fallback,
      }
    }
    if (typeof detail === 'string') {
      return { message: detail }
    }
  }
  return { message: fallback }
}
