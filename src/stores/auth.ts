import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import axios from 'axios'
import { api } from '@/lib/api'
import type { MeResponse, TokenPair } from '@/types/api'

const ME_CACHE_KEY = 'kasirin_me_cache'

export const useAuthStore = defineStore('auth', () => {
  const accessToken = ref<string | null>(localStorage.getItem('kasirin_access_token'))
  const refreshToken = ref<string | null>(localStorage.getItem('kasirin_refresh_token'))
  const me = ref<MeResponse | null>(null)
  const initialized = ref(false)

  const isAuthenticated = computed(() => Boolean(accessToken.value && me.value))
  const isPremium = computed(() => me.value?.plan.code === 'premium')
  const roleCode = computed(() => me.value?.user.role_code || '')

  function hasPermission(code: string): boolean {
    return me.value?.permissions.includes(code) ?? false
  }

  function saveMeCache(profile: MeResponse) {
    try {
      localStorage.setItem(ME_CACHE_KEY, JSON.stringify(profile))
    } catch {
      // ignore storage quota errors
    }
  }

  function loadMeCache(): MeResponse | null {
    try {
      const raw = localStorage.getItem(ME_CACHE_KEY)
      return raw ? (JSON.parse(raw) as MeResponse) : null
    } catch {
      return null
    }
  }

  function setSession(tokens: TokenPair, profile: MeResponse) {
    accessToken.value = tokens.access_token
    refreshToken.value = tokens.refresh_token
    me.value = profile
    localStorage.setItem('kasirin_access_token', tokens.access_token)
    localStorage.setItem('kasirin_refresh_token', tokens.refresh_token)
    saveMeCache(profile)
    initialized.value = true
  }

  async function fetchMe(): Promise<boolean> {
    if (!accessToken.value) {
      initialized.value = true
      return false
    }

    // Offline reload fallback using cached profile
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      const cached = loadMeCache()
      if (cached) {
        me.value = cached
        initialized.value = true
        return true
      }
    }

    try {
      const res = await api.get<MeResponse>('/auth/me')
      me.value = res.data
      accessToken.value = localStorage.getItem('kasirin_access_token')
      saveMeCache(res.data)
      initialized.value = true
      return true
    } catch (err) {
      // If network error (server unreachable / offline), allow cached session
      if (axios.isAxiosError(err) && !err.response) {
        const cached = loadMeCache()
        if (cached) {
          me.value = cached
          initialized.value = true
          return true
        }
      }
      clearSession()
      initialized.value = true
      return false
    }
  }

  async function login(identifier: string, password: string, tenantSlug?: string) {
    const res = await api.post<{ tokens: TokenPair; me: MeResponse }>('/auth/login', {
      identifier,
      password,
      tenant_slug: tenantSlug || null,
    })
    setSession(res.data.tokens, res.data.me)
  }

  async function register(payload: {
    tenant_name: string
    business_type: string
    phone?: string
    address?: string
    full_name: string
    username: string
    email: string
    password: string
    plan_code: 'biasa' | 'premium'
  }) {
    const res = await api.post<{ tokens: TokenPair; me: MeResponse }>('/auth/register', payload)
    setSession(res.data.tokens, res.data.me)
  }

  async function logout() {
    try {
      await api.post('/auth/logout', { refresh_token: refreshToken.value })
    } catch {
      // ignore network error during logout
    }
    clearSession()
  }

  function clearSession() {
    accessToken.value = null
    refreshToken.value = null
    me.value = null
    localStorage.removeItem('kasirin_access_token')
    localStorage.removeItem('kasirin_refresh_token')
    localStorage.removeItem(ME_CACHE_KEY)
  }

  return {
    accessToken,
    refreshToken,
    me,
    initialized,
    isAuthenticated,
    isPremium,
    roleCode,
    hasPermission,
    setSession,
    fetchMe,
    login,
    register,
    logout,
    clearSession,
  }
})
