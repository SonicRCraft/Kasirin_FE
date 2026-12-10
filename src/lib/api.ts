import axios from 'axios'

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'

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
  const token = localStorage.getItem('kasirin_access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

let refreshPromise: Promise<string | null> | null = null

async function tryRefreshToken(): Promise<string | null> {
  const refreshToken = localStorage.getItem('kasirin_refresh_token')
  if (!refreshToken) return null
  try {
    const res = await axios.post(`${API_BASE_URL}/api/v1/auth/refresh`, {
      refresh_token: refreshToken,
    })
    const { access_token, refresh_token } = res.data
    localStorage.setItem('kasirin_access_token', access_token)
    localStorage.setItem('kasirin_refresh_token', refresh_token)
    return access_token
  } catch {
    localStorage.removeItem('kasirin_access_token')
    localStorage.removeItem('kasirin_refresh_token')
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
