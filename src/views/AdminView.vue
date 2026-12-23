<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Check, ExternalLink, RefreshCw, ShieldCheck, Store, Users, Wallet, X } from 'lucide-vue-next'
import Alert from '@/components/ui/Alert.vue'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Table from '@/components/ui/Table.vue'
import { api, extractApiError, resolveBackendUrl } from '@/lib/api'
import { formatDateTimeID, formatIDR } from '@/lib/utils'

interface AdminOverview {
  total_tenants: number
  active_tenants: number
  trial_tenants: number
  pending_payment_tenants: number
  waiting_invoices: number
  total_revenue_paid: number
}

interface AdminInvoice {
  id: string
  invoice_number: string
  invoice_type: string
  amount: number
  status: string
  payment_method: string | null
  proof_object_key: string | null
  proof_url: string | null
  paid_at: string | null
  created_at: string
  tenant_id: string
  tenant_name: string
  tenant_slug: string
  plan_name: string
}

interface AdminTenant {
  id: string
  tenant_name: string
  slug: string
  business_type: string
  phone: string | null
  is_active: boolean
  owner_name: string
  owner_email: string
  plan_code: string
  plan_name: string
  subscription_status: string
  ends_at: string | null
  active_users: number
  effective_max_users: number
  created_at: string
}

const activeTab = ref<'invoices' | 'tenants'>('invoices')
const statusFilter = ref<'waiting' | 'all' | 'paid' | 'rejected'>('waiting')
const overview = ref<AdminOverview | null>(null)
const invoices = ref<AdminInvoice[]>([])
const tenants = ref<AdminTenant[]>([])
const loading = ref(true)
const busyId = ref<string | null>(null)
const msg = ref('')
const errMsg = ref('')

async function loadAll() {
  loading.value = true
  try {
    const [ovRes, invRes, tenRes] = await Promise.all([
      api.get<AdminOverview>('/admin/overview'),
      api.get<AdminInvoice[]>(`/admin/invoices?status_filter=${statusFilter.value}`),
      api.get<AdminTenant[]>('/admin/tenants'),
    ])
    overview.value = ovRes.data
    invoices.value = invRes.data
    tenants.value = tenRes.data
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal memuat data SuperAdmin.').message
  } finally {
    loading.value = false
  }
}

async function reloadInvoices() {
  try {
    const invRes = await api.get<AdminInvoice[]>(`/admin/invoices?status_filter=${statusFilter.value}`)
    invoices.value = invRes.data
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal memuat daftar tagihan.').message
  }
}

onMounted(loadAll)

async function approveInvoice(inv: AdminInvoice) {
  msg.value = ''
  errMsg.value = ''
  busyId.value = inv.id
  try {
    const res = await api.post<{ ok: boolean; message: string }>(`/admin/invoices/${inv.id}/approve`)
    msg.value = res.data.message
    await loadAll()
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal menyetujui pembayaran.').message
  } finally {
    busyId.value = null
  }
}

async function rejectInvoice(inv: AdminInvoice) {
  const reason = prompt(`Alasan menolak tagihan ${inv.invoice_number} (opsional):`) ?? ''
  msg.value = ''
  errMsg.value = ''
  busyId.value = inv.id
  try {
    const res = await api.post<{ ok: boolean; message: string }>(`/admin/invoices/${inv.id}/reject`, {
      reason: reason.trim() || null,
    })
    msg.value = res.data.message
    await loadAll()
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal menolak pembayaran.').message
  } finally {
    busyId.value = null
  }
}

async function extendTenant(t: AdminTenant, planCode: 'biasa' | 'premium', days = 30) {
  msg.value = ''
  errMsg.value = ''
  busyId.value = t.id
  try {
    await api.post(`/admin/tenants/${t.id}/manage`, {
      action: 'extend',
      plan_code: planCode,
      days,
    })
    msg.value = `Toko '${t.tenant_name}' diaktifkan ke ${planCode === 'premium' ? 'Premium' : 'Reguler'} (+${days} hari).`
    await loadAll()
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal memperbarui langganan toko.').message
  } finally {
    busyId.value = null
  }
}

async function toggleTenantActive(t: AdminTenant) {
  msg.value = ''
  errMsg.value = ''
  busyId.value = t.id
  try {
    await api.post(`/admin/tenants/${t.id}/manage`, { action: 'toggle_active' })
    msg.value = `Status akses toko '${t.tenant_name}' diperbarui.`
    await loadAll()
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal mengubah status toko.').message
  } finally {
    busyId.value = null
  }
}
</script>

<template>
  <div class="space-y-6">
    <Alert v-if="msg" variant="success">{{ msg }}</Alert>
    <Alert v-if="errMsg" variant="destructive">{{ errMsg }}</Alert>

    <!-- KPI Overview Cards -->
    <div v-if="overview" class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Card class="p-4">
        <div class="flex items-center justify-between text-xs text-muted-foreground">
          <span>Total Toko Terdaftar</span>
          <Store class="h-4 w-4 text-blue-600" />
        </div>
        <p class="mt-2 font-display text-2xl font-bold tabular-nums">{{ overview.total_tenants }}</p>
        <p class="mt-0.5 text-[11px] text-muted-foreground">
          {{ overview.active_tenants }} aktif · {{ overview.trial_tenants }} trial ·
          {{ overview.pending_payment_tenants }} menunggu bayar
        </p>
      </Card>

      <Card class="p-4">
        <div class="flex items-center justify-between text-xs text-muted-foreground">
          <span>Menunggu Verifikasi</span>
          <ShieldCheck class="h-4 w-4 text-amber-600" />
        </div>
        <p class="mt-2 font-display text-2xl font-bold text-amber-600 tabular-nums">
          {{ overview.waiting_invoices }}
        </p>
        <p class="mt-0.5 text-[11px] text-muted-foreground">Tagihan perlu dicek &amp; approve</p>
      </Card>

      <Card class="p-4">
        <div class="flex items-center justify-between text-xs text-muted-foreground">
          <span>Toko Berbayar Aktif</span>
          <Users class="h-4 w-4 text-emerald-600" />
        </div>
        <p class="mt-2 font-display text-2xl font-bold text-emerald-600 tabular-nums">
          {{ overview.active_tenants }}
        </p>
        <p class="mt-0.5 text-[11px] text-muted-foreground">Reguler &amp; Premium aktif</p>
      </Card>

      <Card class="p-4">
        <div class="flex items-center justify-between text-xs text-muted-foreground">
          <span>Total Pendapatan Lunas</span>
          <Wallet class="h-4 w-4 text-blue-600" />
        </div>
        <p class="mt-2 font-display text-2xl font-bold text-blue-600 tabular-nums">
          {{ formatIDR(overview.total_revenue_paid) }}
        </p>
        <p class="mt-0.5 text-[11px] text-muted-foreground">Akumulasi tagihan disetujui</p>
      </Card>
    </div>

    <!-- Tab Controls -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="inline-flex rounded-lg border border-border bg-card p-1">
        <button
          type="button"
          @click="activeTab = 'invoices'"
          :class="[
            'rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
            activeTab === 'invoices' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          ]"
        >
          Verifikasi Pembayaran ({{ overview?.waiting_invoices ?? 0 }})
        </button>
        <button
          type="button"
          @click="activeTab = 'tenants'"
          :class="[
            'rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
            activeTab === 'tenants' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
          ]"
        >
          Kelola Toko / Tenant ({{ tenants.length }})
        </button>
      </div>

      <div class="flex items-center gap-2">
        <select
          v-if="activeTab === 'invoices'"
          v-model="statusFilter"
          @change="reloadInvoices"
          class="h-9 rounded-md border border-input bg-card px-3 text-xs font-medium"
        >
          <option value="waiting">Menunggu Verifikasi</option>
          <option value="paid">Sudah Disetujui (Lunas)</option>
          <option value="rejected">Ditolak</option>
          <option value="all">Semua Tagihan</option>
        </select>

        <Button size="sm" variant="outline" :disabled="loading" @click="loadAll">
          <RefreshCw class="h-3.5 w-3.5" />
          Segarkan
        </Button>
      </div>
    </div>

    <!-- Tab 1: Invoices Approval -->
    <Card v-if="activeTab === 'invoices'" class="p-5">
      <h3 class="mb-3 text-base font-bold">Daftar Tagihan &amp; Bukti Transfer Pelanggan</h3>
      <Table>
        <thead>
          <tr class="border-b border-border text-left text-xs text-muted-foreground">
            <th class="pb-2">Toko &amp; Subdomain</th>
            <th class="pb-2">Invoice &amp; Jenis</th>
            <th class="pb-2">Nominal</th>
            <th class="pb-2">Status</th>
            <th class="pb-2">Bukti Transfer</th>
            <th class="pb-2 text-right">Aksi Admin</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border text-sm">
          <tr v-if="invoices.length === 0">
            <td colspan="6" class="py-8 text-center text-muted-foreground">
              Tidak ada tagihan pada filter ini.
            </td>
          </tr>
          <tr v-for="inv in invoices" :key="inv.id">
            <td class="py-3">
              <p class="font-semibold text-foreground">{{ inv.tenant_name }}</p>
              <p class="font-mono text-[11px] text-blue-600">{{ inv.tenant_slug }}.kioshub.my.id</p>
            </td>
            <td class="py-3">
              <p class="font-mono text-xs font-semibold">{{ inv.invoice_number }}</p>
              <p class="text-[11px] text-muted-foreground">
                {{ inv.invoice_type }} · {{ inv.payment_method || 'manual' }}
              </p>
            </td>
            <td class="py-3 font-semibold tabular-nums">{{ formatIDR(inv.amount) }}</td>
            <td class="py-3">
              <Badge
                :variant="
                  inv.status === 'paid'
                    ? 'success'
                    : inv.status === 'rejected'
                      ? 'destructive'
                      : 'warning'
                "
              >
                {{ inv.status }}
              </Badge>
              <p class="mt-0.5 text-[10px] text-muted-foreground">{{ formatDateTimeID(inv.created_at) }}</p>
            </td>
            <td class="py-3">
              <a
                v-if="inv.proof_url"
                :href="resolveBackendUrl(inv.proof_url)"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-semibold text-blue-600 hover:bg-muted"
              >
                <ExternalLink class="h-3 w-3" /> Lihat Bukti
              </a>
              <span v-else class="text-xs text-muted-foreground">Belum diunggah</span>
            </td>
            <td class="py-3 text-right">
              <div v-if="inv.status !== 'paid'" class="inline-flex items-center gap-1.5">
                <Button
                  size="sm"
                  :disabled="busyId === inv.id"
                  @click="approveInvoice(inv)"
                >
                  <Check class="h-3.5 w-3.5" /> Approve
                </Button>
                <Button
                  v-if="inv.status !== 'rejected'"
                  size="sm"
                  variant="outline"
                  :disabled="busyId === inv.id"
                  @click="rejectInvoice(inv)"
                >
                  <X class="h-3.5 w-3.5" /> Tolak
                </Button>
              </div>
              <span v-else class="text-xs font-medium text-emerald-700">Lunas</span>
            </td>
          </tr>
        </tbody>
      </Table>
    </Card>

    <!-- Tab 2: Tenants Management -->
    <Card v-else class="p-5">
      <h3 class="mb-3 text-base font-bold">Daftar Seluruh Toko KiosHub</h3>
      <Table>
        <thead>
          <tr class="border-b border-border text-left text-xs text-muted-foreground">
            <th class="pb-2">Toko &amp; Subdomain</th>
            <th class="pb-2">Pemilik</th>
            <th class="pb-2">Paket &amp; Status</th>
            <th class="pb-2">User</th>
            <th class="pb-2">Berakhir</th>
            <th class="pb-2 text-right">Aksi Admin</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border text-sm">
          <tr v-if="tenants.length === 0">
            <td colspan="6" class="py-8 text-center text-muted-foreground">Belum ada toko terdaftar.</td>
          </tr>
          <tr v-for="t in tenants" :key="t.id">
            <td class="py-3">
              <p class="font-semibold text-foreground">{{ t.tenant_name }}</p>
              <p class="font-mono text-[11px] text-blue-600">{{ t.slug }}.kioshub.my.id</p>
            </td>
            <td class="py-3">
              <p class="text-xs font-medium">{{ t.owner_name }}</p>
              <p class="text-[11px] text-muted-foreground">{{ t.owner_email }}</p>
            </td>
            <td class="py-3">
              <div class="flex flex-wrap items-center gap-1.5">
                <Badge :variant="t.plan_code === 'premium' ? 'success' : 'secondary'">
                  {{ t.plan_name }}
                </Badge>
                <Badge :variant="t.subscription_status === 'active' ? 'success' : 'warning'">
                  {{ t.subscription_status }}
                </Badge>
              </div>
            </td>
            <td class="py-3 text-xs tabular-nums">
              {{ t.active_users }} / {{ t.effective_max_users }}
            </td>
            <td class="py-3 text-xs text-muted-foreground">
              {{ t.ends_at ? formatDateTimeID(t.ends_at) : '-' }}
            </td>
            <td class="py-3 text-right">
              <div class="inline-flex flex-wrap justify-end gap-1.5">
                <Button size="sm" variant="outline" :disabled="busyId === t.id" @click="extendTenant(t, 'biasa', 30)">
                  +30h Reguler
                </Button>
                <Button size="sm" :disabled="busyId === t.id" @click="extendTenant(t, 'premium', 30)">
                  +30h Premium
                </Button>
                <Button size="sm" variant="outline" :disabled="busyId === t.id" @click="toggleTenantActive(t)">
                  {{ t.is_active ? 'Suspend' : 'Aktifkan' }}
                </Button>
              </div>
            </td>
          </tr>
        </tbody>
      </Table>
    </Card>
  </div>
</template>
