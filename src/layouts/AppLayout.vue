<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  Activity,
  Calculator,
  ClipboardList,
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
  ShoppingCart,
  Truck,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-vue-next'
import BrandLogo from '@/components/BrandLogo.vue'
import OfflineQueueModal from '@/components/OfflineQueueModal.vue'
import Badge from '@/components/ui/Badge.vue'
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

const isOwnerOrSuperAdmin = computed(
  () => auth.roleCode === 'owner' || auth.roleCode === 'superadmin',
)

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
      label: 'Operasional',
      items: [
        {
          name: 'Ringkasan',
          to: '/dashboard',
          icon: LayoutDashboard,
          visible: auth.hasPermission('dashboard.view'),
        },
        {
          name: 'Kasir (POS)',
          to: '/pos',
          icon: ShoppingCart,
          visible: auth.hasPermission('pos.create'),
        },
        {
          name: 'Riwayat & Struk',
          to: '/transactions',
          icon: ReceiptText,
          visible: auth.hasPermission('pos.view'),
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
          visible: auth.hasPermission('product.view'),
        },
        {
          name: 'EOQ & Reorder Point',
          to: '/inventory/eoq-rop',
          icon: Calculator,
          visible: auth.hasPermission('inventory.manage'),
          premiumBadge: !auth.isPremium,
        },
        {
          name: 'Kartu Stok & Opname',
          to: '/inventory/stock',
          icon: ClipboardList,
          visible: auth.hasPermission('inventory.manage'),
          premiumBadge: !auth.isPremium,
        },
        {
          name: 'Supplier & PO',
          to: '/inventory/procurement',
          icon: Truck,
          visible: auth.hasPermission('inventory.manage'),
          premiumBadge: !auth.isPremium,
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
          visible: auth.hasPermission('user.manage'),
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
          visible: auth.hasPermission('billing.manage'),
        },
        {
          name: 'Profil & Struk',
          to: '/settings',
          icon: Settings,
          visible: auth.hasPermission('tenant.manage'),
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
        'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-card transition-transform duration-200 lg:static lg:translate-x-0',
        mobileOpen ? 'translate-x-0' : '-translate-x-full',
      ]"
    >
      <div class="flex h-15 items-center justify-between border-b border-border px-4">
        <div class="flex items-center gap-2.5 min-w-0">
          <BrandLogo class="h-8 w-8 shrink-0" />
          <div class="min-w-0">
            <p class="font-display text-sm font-bold tracking-tight text-foreground leading-none">
              Kasirin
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
                route.path === item.to
                  ? 'bg-accent text-accent-foreground font-semibold'
                  : 'text-slate-600 hover:bg-muted hover:text-foreground',
              ]"
            >
              <span class="flex items-center gap-2.5 min-w-0">
                <component :is="item.icon" class="h-4 w-4 shrink-0" />
                <span class="truncate">{{ item.name }}</span>
              </span>
              <Lock
                v-if="item.premiumBadge"
                class="h-3.5 w-3.5 shrink-0 text-amber-500"
                title="Khusus Paket Premium"
              />
            </router-link>
          </div>
        </div>
      </nav>

      <div class="border-t border-border p-3 space-y-2.5">
        <Button
          v-if="offline.canInstallPwa"
          variant="secondary"
          size="sm"
          class="w-full justify-start text-primary"
          @click="offline.triggerInstall"
        >
          <Download class="h-3.5 w-3.5" />
          Install Aplikasi Kasirin
        </Button>

        <div class="flex items-center justify-between px-1">
          <span class="text-xs text-muted-foreground">Paket</span>
          <Badge :variant="auth.isPremium ? 'success' : 'secondary'">
            {{ auth.me?.plan.name || 'Biasa' }}
          </Badge>
        </div>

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
      <header class="flex h-15 items-center justify-between border-b border-border bg-card px-4 lg:px-6">
        <div class="flex items-center gap-3">
          <button
            type="button"
            class="rounded-md p-1.5 text-muted-foreground hover:bg-muted lg:hidden"
            @click="mobileOpen = true"
          >
            <Menu class="h-5 w-5" />
          </button>
          <h1 class="font-display text-base font-bold tracking-tight sm:text-lg">
            {{ route.meta.title || 'Kasirin' }}
          </h1>
        </div>

        <div class="flex items-center gap-2.5">
          <span class="hidden text-xs font-medium text-muted-foreground md:inline">
            {{ todayLabel }}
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
            v-if="offline.pendingCount > 0 || !offline.isOnline"
            size="sm"
            variant="outline"
            class="border-amber-300 text-amber-800 hover:bg-amber-50"
            @click="queueModalOpen = true"
          >
            <CloudUpload class="h-3.5 w-3.5" />
            <span>Antrean ({{ offline.pendingCount }})</span>
          </Button>

          <router-link v-if="auth.hasPermission('pos.create') && route.path !== '/pos'" to="/pos">
            <Button size="sm">
              <ShoppingCart class="h-3.5 w-3.5" />
              Buka Kasir
            </Button>
          </router-link>
        </div>
      </header>

      <main class="flex-1 p-4 lg:p-6">
        <slot />
      </main>
    </div>

    <OfflineQueueModal :open="queueModalOpen" @update:open="(v) => (queueModalOpen = v)" />
  </div>
</template>
