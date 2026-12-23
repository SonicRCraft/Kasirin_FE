<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Activity,
  AlertTriangle,
  BookOpen,
  Calculator,
  ClipboardList,
  Clock,
  CloudUpload,
  CreditCard,
  Download,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Truck,
  Users,
  Wallet,
  Wifi,
  WifiOff,
  X,
} from 'lucide-vue-next'
import BrandLogo from '@/components/BrandLogo.vue'
import OfflineQueueModal from '@/components/OfflineQueueModal.vue'
import Button from '@/components/ui/Button.vue'
import { useAuthStore } from '@/stores/auth'
import { useOfflineStore } from '@/stores/offline'

const auth = useAuthStore()
const offline = useOfflineStore()
const route = useRoute()
const router = useRouter()
const mobileOpen = ref(false)
const queueModalOpen = ref(false)

onMounted(() => {
  offline.initListeners(auth.me?.tenant.id)
})

watch(
  () => auth.me?.tenant.id,
  (tid) => {
    if (tid) {
      offline.initListeners(tid)
    }
  },
)

const todayLabel = computed(() =>
  new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short' }).format(
    new Date(),
  ),
)

const isSuperAdmin = computed(() => auth.roleCode === 'superadmin')
const isOwnerOrSuperAdmin = computed(
  () => auth.roleCode === 'owner' || auth.roleCode === 'superadmin',
)

const subscriptionBadge = computed(() => {
  if (auth.isSubscriptionExpired) {
    return {
      label: 'Paket Habis',
      pillClass: 'border-rose-200 bg-rose-50 text-rose-700',
    }
  }
  if (auth.me?.subscription_status === 'trialing') {
    return {
      label: 'Trial Reguler',
      pillClass: 'border-amber-200 bg-amber-50 text-amber-800',
    }
  }
  if (auth.isPremium) {
    return {
      label: 'Premium',
      pillClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    }
  }
  return {
    label: 'Reguler',
    pillClass: 'border-blue-200 bg-blue-50 text-blue-700',
  }
})

const subscriptionTimeInfo = computed(() => {
  const rawEnd = auth.me?.subscription_ends_at
  if (!rawEnd) {
    return { remainingLabel: '-', expiresDateLabel: '-', isExpiringSoon: false }
  }
  const endDate = new Date(rawEnd)
  const diffMs = endDate.getTime() - Date.now()

  let remainingLabel = '-'
  let isExpiringSoon = false

  if (Number.isNaN(diffMs) || diffMs <= 0) {
    remainingLabel = 'Masa aktif habis'
    isExpiringSoon = true
  } else if (diffMs < 24 * 60 * 60 * 1000) {
    const hours = Math.max(1, Math.ceil(diffMs / 3600000))
    remainingLabel = `Sisa ${hours} jam`
    isExpiringSoon = true
  } else {
    const days = Math.ceil(diffMs / 86400000)
    remainingLabel = `Sisa ${days} hari`
    isExpiringSoon = days <= 5
  }

  const expiresDateLabel = Number.isNaN(endDate.getTime())
    ? '-'
    : new Intl.DateTimeFormat('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(endDate)

  return { remainingLabel, expiresDateLabel, isExpiringSoon }
})

interface NavItem {
  name: string
  to: string
  icon: unknown
  visible: boolean
  premiumBadge?: boolean
}

const navGroups = computed(() => {
  const groups: Array<{ label: string; items: NavItem[] }> = [
    {
      label: 'Platform Admin',
      items: [
        {
          name: 'Panel SuperAdmin',
          to: '/admin',
          icon: ShieldCheck,
          visible: isSuperAdmin.value,
        },
      ],
    },
    {
      label: 'Operasional',
      items: [
        {
          name: 'Ringkasan',
          to: '/dashboard',
          icon: LayoutDashboard,
          visible: isSuperAdmin.value || auth.hasPermission('dashboard.view'),
        },
        {
          name: 'Kasir (POS)',
          to: '/pos',
          icon: ShoppingCart,
          visible: isSuperAdmin.value || auth.hasPermission('pos.create'),
        },
        {
          name: 'Shift & Laci Kasir',
          to: '/shifts',
          icon: Wallet,
          visible: isSuperAdmin.value || auth.hasPermission('pos.view'),
        },
        {
          name: 'Buku Kasbon',
          to: '/kasbon',
          icon: BookOpen,
          visible: isSuperAdmin.value || auth.hasPermission('pos.view'),
        },
        {
          name: 'Riwayat & Struk',
          to: '/transactions',
          icon: ReceiptText,
          visible: isSuperAdmin.value || auth.hasPermission('pos.view'),
        },
      ],
    },
    {
      label: 'Katalog & Inventori',
      items: [
        {
          name: 'Produk & Kategori',
          to: '/products',
          icon: Package,
          visible: isSuperAdmin.value || auth.hasPermission('product.view'),
        },
        {
          name: 'EOQ & Reorder Point',
          to: '/inventory/eoq-rop',
          icon: Calculator,
          visible: isSuperAdmin.value || auth.hasPermission('inventory.manage'),
          premiumBadge: !isSuperAdmin.value && !auth.isPremium,
        },
        {
          name: 'Kartu Stok & Opname',
          to: '/inventory/stock',
          icon: ClipboardList,
          visible: isSuperAdmin.value || auth.hasPermission('inventory.manage'),
          premiumBadge: !isSuperAdmin.value && !auth.isPremium,
        },
        {
          name: 'Supplier & PO',
          to: '/inventory/procurement',
          icon: Truck,
          visible: isSuperAdmin.value || auth.hasPermission('inventory.manage'),
          premiumBadge: !isSuperAdmin.value && !auth.isPremium,
        },
      ],
    },
    {
      label: 'Pengaturan',
      items: [
        {
          name: 'Manajemen User',
          to: '/users',
          icon: Users,
          visible: isSuperAdmin.value || auth.hasPermission('user.manage'),
        },
        {
          name: 'Audit Log Aktivitas',
          to: '/audit-logs',
          icon: Activity,
          visible: isOwnerOrSuperAdmin.value,
        },
        {
          name: 'Paket & Add-On',
          to: '/subscription',
          icon: CreditCard,
          visible: isSuperAdmin.value || auth.hasPermission('billing.manage'),
        },
        {
          name: 'Profil & Struk',
          to: '/settings',
          icon: Settings,
          visible: isSuperAdmin.value || auth.hasPermission('tenant.manage'),
        },
      ],
    },
  ]

  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => i.visible) }))
    .filter((g) => g.items.length > 0)
})

async function handleLogout() {
  await auth.logout()
  router.push('/login')
}
</script>

<template>
  <div class="flex min-h-screen bg-background">
    <div
      v-if="mobileOpen"
      class="fixed inset-0 z-40 bg-slate-900/40 lg:hidden"
      @click="mobileOpen = false"
    />

    <!-- Sidebar -->
    <aside
      :class="[
        'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-card transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0',
        mobileOpen ? 'translate-x-0' : '-translate-x-full',
      ]"
    >
      <div class="flex h-15 items-center justify-between border-b border-border px-4">
        <div class="flex items-center gap-2.5 min-w-0">
          <BrandLogo class="h-8 w-8 shrink-0" />
          <div class="min-w-0">
            <p class="font-display text-sm font-bold tracking-tight text-foreground leading-none">
              KiosHub
            </p>
            <p class="mt-0.5 truncate text-xs text-muted-foreground">
              {{ auth.me?.tenant.tenant_name || 'WebKasir' }}
            </p>
          </div>
        </div>
        <button class="lg:hidden" @click="mobileOpen = false">
          <X class="h-5 w-5 text-muted-foreground" />
        </button>
      </div>

      <nav class="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        <div v-for="group in navGroups" :key="group.label">
          <p class="mb-1.5 px-2.5 text-[11px] font-semibold text-muted-foreground">
            {{ group.label }}
          </p>
          <div class="space-y-0.5">
            <router-link
              v-for="item in group.items"
              :key="item.to"
              :to="item.to"
              @click="mobileOpen = false"
              :class="[
                'flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
                !isSuperAdmin && auth.isSubscriptionExpired && item.to !== '/subscription'
                  ? 'text-slate-400 cursor-not-allowed opacity-70'
                  : route.path === item.to
                    ? 'bg-accent text-accent-foreground font-semibold'
                    : 'text-slate-600 hover:bg-muted hover:text-foreground',
              ]"
            >
              <span class="flex items-center gap-2.5 min-w-0">
                <component :is="item.icon" class="h-4 w-4 shrink-0" />
                <span class="truncate">{{ item.name }}</span>
              </span>
              <Lock
                v-if="!isSuperAdmin && auth.isSubscriptionExpired && item.to !== '/subscription'"
                class="h-3.5 w-3.5 shrink-0 text-rose-500"
                title="Fitur dikunci - masa aktif paket telah habis"
              />
              <Lock
                v-else-if="item.premiumBadge"
                class="h-3.5 w-3.5 shrink-0 text-amber-500"
                title="Khusus Paket Premium"
              />
            </router-link>
          </div>
        </div>
      </nav>

      <div class="border-t border-border p-3 space-y-2.5">
        <Button
          v-if="!isSuperAdmin && offline.canInstallPwa"
          variant="secondary"
          size="sm"
          class="w-full justify-start text-primary"
          @click="offline.triggerInstall"
        >
          <Download class="h-3.5 w-3.5" />
          Install Aplikasi KiosHub
        </Button>

        <component
          v-if="!isSuperAdmin"
          :is="auth.hasPermission('billing.manage') ? 'router-link' : 'div'"
          :to="auth.hasPermission('billing.manage') ? '/subscription' : undefined"
          class="block rounded-lg border border-border bg-background px-3 py-2.5 transition-colors hover:border-slate-300"
        >
          <div class="flex items-center justify-between gap-2">
            <span class="text-[11px] font-medium text-muted-foreground">Paket Aktif</span>
            <span
              :class="[
                'inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold',
                subscriptionBadge.pillClass,
              ]"
            >
              {{ subscriptionBadge.label }}
            </span>
          </div>
          <div class="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
            <span
              :class="[
                'inline-flex items-center gap-1 font-semibold tabular-nums',
                subscriptionTimeInfo.isExpiringSoon ? 'text-amber-700' : 'text-foreground',
              ]"
            >
              <Clock class="h-3 w-3 shrink-0" />
              {{ subscriptionTimeInfo.remainingLabel }}
            </span>
            <span class="text-muted-foreground">s/d {{ subscriptionTimeInfo.expiresDateLabel }}</span>
          </div>
        </component>

        <div class="rounded-lg border border-border bg-background px-3 py-2">
          <p class="truncate text-xs font-semibold text-foreground">{{ auth.me?.user.full_name }}</p>
          <p class="text-[11px] text-muted-foreground">{{ auth.me?.user.role_name }}</p>
        </div>

        <Button variant="outline" size="sm" class="w-full justify-start" @click="handleLogout">
          <LogOut class="h-3.5 w-3.5" />
          Keluar Sesi
        </Button>
      </div>
    </aside>

    <!-- Main area -->
    <div class="flex flex-1 flex-col min-w-0">
      <header class="sticky top-0 z-30 flex h-15 items-center justify-between border-b border-border bg-card px-4 lg:px-6">
        <div class="flex items-center gap-3">
          <button
            type="button"
            class="rounded-md p-1.5 text-muted-foreground hover:bg-muted lg:hidden"
            @click="mobileOpen = true"
          >
            <Menu class="h-5 w-5" />
          </button>
          <h1 class="font-display text-base font-bold tracking-tight sm:text-lg">
            {{ route.meta.title || 'KiosHub' }}
          </h1>
        </div>

        <div class="flex items-center gap-2.5">
          <span class="hidden text-xs font-medium text-muted-foreground md:inline">
            {{ todayLabel }}
          </span>

          <!-- SuperAdmin Badge -->
          <span
            v-if="isSuperAdmin"
            class="hidden items-center gap-1.5 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700 sm:inline-flex"
          >
            <ShieldCheck class="h-3.5 w-3.5 shrink-0" />
            <span>SuperAdmin &middot; Full Access</span>
          </span>

          <!-- Plan & Remaining Time Pill -->
          <span
            v-if="!isSuperAdmin"
            :class="[
              'hidden items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold sm:inline-flex',
              subscriptionBadge.pillClass,
            ]"
          >
            <Clock class="h-3.5 w-3.5 shrink-0" />
            <span>{{ subscriptionBadge.label }} &middot; {{ subscriptionTimeInfo.remainingLabel }}</span>
          </span>

          <!-- Online / Offline Status Pill -->
          <span
            :class="[
              'inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium',
              offline.isOnline
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-amber-200 bg-amber-50 text-amber-800',
            ]"
          >
            <Wifi v-if="offline.isOnline" class="h-3.5 w-3.5" />
            <WifiOff v-else class="h-3.5 w-3.5" />
            <span class="hidden sm:inline">{{ offline.isOnline ? 'Online' : 'Offline' }}</span>
          </span>

          <!-- Offline Queue Button -->
          <Button
            v-if="!isSuperAdmin && (offline.pendingCount > 0 || !offline.isOnline)"
            size="sm"
            variant="outline"
            class="border-amber-300 text-amber-800 hover:bg-amber-50"
            @click="queueModalOpen = true"
          >
            <CloudUpload class="h-3.5 w-3.5" />
            <span>Antrean ({{ offline.pendingCount }})</span>
          </Button>

          <router-link v-if="(isSuperAdmin || (!auth.isSubscriptionExpired && auth.hasPermission('pos.create'))) && route.path !== '/pos'" to="/pos">
            <Button size="sm">
              <ShoppingCart class="h-3.5 w-3.5" />
              Buka Kasir
            </Button>
          </router-link>
        </div>
      </header>

      <!-- Locked Banner when Subscription Expired -->
      <div
        v-if="!isSuperAdmin && auth.isSubscriptionExpired"
        class="border-b border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900 lg:px-6"
      >
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <Lock class="h-4 w-4 shrink-0 text-rose-600" />
            <span>
              <strong>Semua fitur toko dikunci:</strong> Masa aktif paket Anda telah berakhir pada
              <strong>{{ subscriptionTimeInfo.expiresDateLabel }}</strong>. Silakan perpanjang paket
              untuk membuka kembali Kasir (POS), Produk, Laporan, dan Inventori.
            </span>
          </div>
          <router-link
            v-if="route.path !== '/subscription'"
            to="/subscription"
            class="rounded-lg bg-rose-600 px-3 py-1.5 font-semibold text-white hover:bg-rose-700"
          >
            Perpanjang Paket Sekarang
          </router-link>
        </div>
      </div>

      <!-- 5-Day Expiry Warning Banner -->
      <div
        v-else-if="!isSuperAdmin && auth.isExpiringWithin5Days"
        class="border-b border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 lg:px-6"
      >
        <div class="flex flex-wrap items-center justify-between gap-3">
          <div class="flex items-center gap-2.5">
            <AlertTriangle class="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Peringatan Masa Aktif:</strong> Paket
              <strong>{{ subscriptionBadge.label }}</strong> Anda tinggal
              <strong>{{ subscriptionTimeInfo.remainingLabel }}</strong> (berakhir
              <strong>{{ subscriptionTimeInfo.expiresDateLabel }}</strong>). Segera perpanjang agar
              fitur toko tidak terkunci otomatis.
            </span>
          </div>
          <router-link
            v-if="auth.hasPermission('billing.manage') && route.path !== '/subscription'"
            to="/subscription"
            class="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
          >
            Perpanjang Paket &rarr;
          </router-link>
        </div>
      </div>

      <main class="flex-1 p-4 lg:p-6">
        <slot />
      </main>
    </div>

    <OfflineQueueModal :open="queueModalOpen" @update:open="(v) => (queueModalOpen = v)" />
  </div>
</template>
