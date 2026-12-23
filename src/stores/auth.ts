import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import axios from 'axios'
import { api } from '@/lib/api'
import type { MeResponse, TokenPair } from '@/types/api'

const ME_CACHE_KEY = 'kioshub_me_cache'

export const useAuthStore = defineStore('auth', () => {
  const accessToken = ref<string | null>(localStorage.getItem('kioshub_access_token'))
  const refreshToken = ref<string | null>(localStorage.getItem('kioshub_refresh_token'))
  const me = ref<MeResponse | null>(null)
  const initialized = ref(false)

  const isAuthenticated = computed(() => Boolean(accessToken.value && me.value))
  const hasActiveSubscription = computed(() => {
    if (!me.value) return false
    if (me.value.user.role_code === 'superadmin') return true
    const statusOk =
      me.value.subscription_status === 'trialing' || me.value.subscription_status === 'active'
    const endsAt = new Date(me.value.subscription_ends_at).getTime()
    return statusOk && !Number.isNaN(endsAt) && endsAt > Date.now()
  })
  const isSubscriptionExpired = computed(() =>
    Boolean(me.value && !hasActiveSubscription.value && me.value.subscription_status !== 'pending_payment'),
  )
  const daysUntilExpiry = computed(() => {
    if (!me.value) return 0
    const endsAt = new Date(me.value.subscription_ends_at).getTime()
    if (Number.isNaN(endsAt)) return 0
    const diffMs = endsAt - Date.now()
    if (diffMs <= 0) return 0
    return Math.ceil(diffMs / 86400000)
  })
  const isExpiringWithin5Days = computed(() =>
    Boolean(hasActiveSubscription.value && daysUntilExpiry.value > 0 && daysUntilExpiry.value <= 5),
  )
  const isPremium = computed(() => me.value?.plan.code === 'premium' || me.value?.user.role_code === 'superadmin')
  const roleCode = computed(() => me.value?.user.role_code || '')

  function hasPermission(code: string): boolean {
    if (me.value?.user.role_code === 'superadmin') return true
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
    localStorage.setItem('kioshub_access_token', tokens.access_token)
    localStorage.setItem('kioshub_refresh_token', tokens.refresh_token)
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
      accessToken.value = localStorage.getItem('kioshub_access_token')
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
    localStorage.removeItem('kioshub_access_token')
    localStorage.removeItem('kioshub_refresh_token')
    localStorage.removeItem(ME_CACHE_KEY)
  }

  return {
    accessToken,
    refreshToken,
    me,
    initialized,
    isAuthenticated,
    hasActiveSubscription,
    isSubscriptionExpired,
    daysUntilExpiry,
    isExpiringWithin5Days,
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
