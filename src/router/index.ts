import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      redirect: '/dashboard',
    },
    {
      path: '/login',
      name: 'login',
      component: () => import('@/views/LoginView.vue'),
      meta: { guestOnly: true, title: 'Masuk WebKasir' },
    },
    {
      path: '/register',
      name: 'register',
      component: () => import('@/views/RegisterView.vue'),
      meta: { guestOnly: true, title: 'Daftar Toko Baru' },
    },
    {
      path: '/dashboard',
      name: 'dashboard',
      component: () => import('@/views/DashboardView.vue'),
      meta: { requiresAuth: true, permission: 'dashboard.view', title: 'Ringkasan Toko' },
    },
    {
      path: '/pos',
      name: 'pos',
      component: () => import('@/views/PosView.vue'),
      meta: { requiresAuth: true, permission: 'pos.create', title: 'Kasir (POS)' },
    },
    {
      path: '/shifts',
      name: 'shifts',
      component: () => import('@/views/ShiftsView.vue'),
      meta: { requiresAuth: true, permission: 'pos.view', title: 'Shift & Laci Kasir' },
    },
    {
      path: '/kasbon',
      name: 'kasbon',
      component: () => import('@/views/KasbonView.vue'),
      meta: { requiresAuth: true, permission: 'pos.view', title: 'Buku Kasbon & Piutang' },
    },
    {
      path: '/transactions',
      name: 'transactions',
      component: () => import('@/views/TransactionsView.vue'),
      meta: { requiresAuth: true, permission: 'pos.view', title: 'Riwayat Transaksi & Struk' },
    },
    {
      path: '/products',
      name: 'products',
      component: () => import('@/views/ProductsView.vue'),
      meta: { requiresAuth: true, permission: 'product.view', title: 'Produk & Kategori' },
    },
    {
      path: '/inventory/eoq-rop',
      name: 'inventory-eoq-rop',
      component: () => import('@/views/InventoryEoqView.vue'),
      meta: { requiresAuth: true, permission: 'inventory.manage', title: 'EOQ & Reorder Point (ROP)' },
    },
    {
      path: '/inventory/stock',
      name: 'inventory-stock',
      component: () => import('@/views/StockMovementsView.vue'),
      meta: { requiresAuth: true, permission: 'inventory.manage', title: 'Kartu Stok & Stock Opname' },
    },
    {
      path: '/inventory/procurement',
      name: 'inventory-procurement',
      component: () => import('@/views/SuppliersPoView.vue'),
      meta: { requiresAuth: true, permission: 'inventory.manage', title: 'Supplier & Purchase Order' },
    },
    {
      path: '/users',
      name: 'users',
      component: () => import('@/views/UsersView.vue'),
      meta: { requiresAuth: true, permission: 'user.manage', title: 'Manajemen User & Kuota' },
    },
    {
      path: '/audit-logs',
      name: 'audit-logs',
      component: () => import('@/views/AuditLogView.vue'),
      meta: { requiresAuth: true, ownerOnly: true, title: 'Audit Log Aktivitas Toko' },
    },
    {
      path: '/subscription',
      name: 'subscription',
      component: () => import('@/views/SubscriptionView.vue'),
      meta: { requiresAuth: true, permission: 'billing.manage', title: 'Paket & Add-On User' },
    },
    {
      path: '/settings',
      name: 'settings',
      component: () => import('@/views/SettingsView.vue'),
      meta: { requiresAuth: true, permission: 'tenant.manage', title: 'Profil Toko & Struk' },
    },
    {
      path: '/admin',
      name: 'admin',
      component: () => import('@/views/AdminView.vue'),
      meta: { requiresAuth: true, superadminOnly: true, title: 'Panel SuperAdmin KiosHub' },
    },
  ],
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  if (!auth.initialized) {
    await auth.fetchMe()
  }

  const isAdminHost =
    typeof window !== 'undefined' && window.location.hostname === 'app.kioshub.my.id'

  if (auth.isAuthenticated && isAdminHost && auth.roleCode !== 'superadmin') {
    const slug = auth.me?.tenant.slug
    auth.clearSession()
    if (slug && typeof window !== 'undefined') {
      window.location.href = `https://${slug}.kioshub.my.id/login`
      return false
    }
    return { path: '/login', query: { reason: 'admin_host_only' } }
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  if (to.meta.requiresAuth && auth.isAuthenticated && !auth.hasActiveSubscription) {
    if (auth.roleCode === 'owner' && auth.me?.subscription_status !== 'pending_payment') {
      if (to.path === '/subscription') return true
      return { path: '/subscription', query: { expired: '1' } }
    }
    auth.clearSession()
    return { path: '/login', query: { reason: 'subscription_inactive' } }
  }
  if (to.meta.guestOnly && auth.isAuthenticated) {
    if (!auth.hasActiveSubscription && auth.roleCode === 'owner' && auth.me?.subscription_status !== 'pending_payment') {
      return { path: '/subscription', query: { expired: '1' } }
    }
    if (auth.hasActiveSubscription) {
      return auth.roleCode === 'superadmin' ? '/admin' : '/dashboard'
    }
  }
  if (to.meta.superadminOnly && auth.roleCode !== 'superadmin') {
    return '/dashboard'
  }
  if (auth.roleCode === 'superadmin') {
    return true
  }
  if (to.meta.ownerOnly && auth.roleCode !== 'owner') {
    return '/dashboard'
  }
  if (to.meta.permission && !auth.hasPermission(String(to.meta.permission))) {
    return auth.hasPermission('pos.create') ? '/pos' : '/dashboard'
  }
  return true
})

export default router
