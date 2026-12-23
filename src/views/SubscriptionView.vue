<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Check, CreditCard, Globe, Lock, Minus, Plus, Upload, UserPlus } from 'lucide-vue-next'
import Alert from '@/components/ui/Alert.vue'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Table from '@/components/ui/Table.vue'
import { api, extractApiError } from '@/lib/api'
import { formatDateTimeID, formatIDR } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import type { PlanSummary, SubscriptionCurrentResponse } from '@/types/api'

const auth = useAuthStore()
const current = ref<SubscriptionCurrentResponse | null>(null)
const plans = ref<PlanSummary[]>([])
const loading = ref(true)
const msg = ref('')
const errMsg = ref('')
const busy = ref(false)

const desiredSubdomain = ref('')
const subdomainCheckMsg = ref('')
const subdomainAvailable = ref<boolean | null>(null)
const checkingSubdomain = ref(false)

const extraUsers = ref(0)
const payMethod = ref<'qris' | 'bank_transfer'>('qris')

const isTrial = computed(() => current.value?.status === 'trialing')
const isTrialOrExpired = computed(
  () => current.value?.status === 'trialing' || auth.isSubscriptionExpired,
)

const pendingInvoices = computed(() =>
  (current.value?.invoices || []).filter((i) => i.status === 'pending' || i.status === 'unpaid' || i.status === 'waiting_verification' || i.status === 'rejected'),
)

async function loadSubscription() {
  loading.value = true
  try {
    const [curRes, plansRes] = await Promise.all([
      api.get<SubscriptionCurrentResponse>('/subscriptions/current'),
      api.get<PlanSummary[]>('/subscriptions/plans'),
    ])
    current.value = curRes.data
    plans.value = plansRes.data
    if (!desiredSubdomain.value && auth.me?.tenant.slug) {
      desiredSubdomain.value = auth.me.tenant.slug
    }
  } finally {
    loading.value = false
  }
}

onMounted(loadSubscription)

async function checkSubdomain() {
  const clean = desiredSubdomain.value.trim().toLowerCase()
  if (!clean) {
    subdomainAvailable.value = false
    subdomainCheckMsg.value = 'Masukkan nama subdomain terlebih dahulu.'
    return
  }
  checkingSubdomain.value = true
  try {
    const res = await api.get<{ slug: string; available: boolean; message: string }>(
      `/tenant/check-subdomain?slug=${encodeURIComponent(clean)}`,
    )
    if (clean === auth.me?.tenant.slug) {
      subdomainAvailable.value = true
      subdomainCheckMsg.value = `Subdomain ${clean}.kioshub.my.id adalah subdomain toko Anda saat ini.`
    } else {
      subdomainAvailable.value = res.data.available
      subdomainCheckMsg.value = res.data.message
    }
  } catch {
    subdomainAvailable.value = false
    subdomainCheckMsg.value = 'Gagal memeriksa ketersediaan subdomain.'
  } finally {
    checkingSubdomain.value = false
  }
}

async function createAddonInvoice(qty: number) {
  msg.value = ''
  errMsg.value = ''
  busy.value = true
  try {
    const res = await api.post<SubscriptionCurrentResponse>('/subscriptions/addons', {
      quantity: qty,
      payment_method: payMethod.value,
      auto_activate: false,
    })
    current.value = res.data
    msg.value = `Tagihan Add-On +${qty} user berhasil dibuat. Selesaikan pembayaran di panel Tagihan Menunggu Pembayaran agar slot user bertambah.`
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal membuat tagihan add-on user.').message
  } finally {
    busy.value = false
  }
}

async function switchPlan(code: 'biasa' | 'premium') {
  msg.value = ''
  errMsg.value = ''
  busy.value = true
  try {
    const cleanSub = desiredSubdomain.value.trim().toLowerCase()
    const res = await api.post<SubscriptionCurrentResponse>('/subscriptions/upgrade', {
      target_plan_code: code,
      payment_method: payMethod.value,
      auto_activate: false,
      desired_subdomain: cleanSub || undefined,
      extra_users: extraUsers.value,
    })
    current.value = res.data
    await auth.fetchMe()
    const planLabel = code === 'biasa' ? 'Paket Reguler (Biasa)' : 'Paket Premium'
    const extraNote = extraUsers.value > 0 ? ` + ${extraUsers.value} Add User` : ''
    extraUsers.value = 0
    msg.value = `Tagihan ${planLabel}${extraNote} dibuat. Silakan unggah bukti transfer di panel Tagihan Menunggu Pembayaran untuk diverifikasi Admin KiosHub.`
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal memproses pembelian paket.').message
  } finally {
    busy.value = false
  }
}

async function payInvoice(invoiceId: string) {
  msg.value = ''
  errMsg.value = ''
  busy.value = true
  try {
    const res = await api.post<SubscriptionCurrentResponse>(`/subscriptions/invoices/${invoiceId}/pay`, {
      payment_method: payMethod.value,
    })
    current.value = res.data
    await auth.fetchMe()
    msg.value = `Pembayaran berhasil dikonfirmasi! Kuota user aktif Anda sekarang ${res.data.quota.effective_max_users} user.`
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal memproses pembayaran invoice.').message
  } finally {
    busy.value = false
  }
}

async function uploadProof(invoiceId: string, event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  const fd = new FormData()
  fd.append('file', file)
  await api.post(`/subscriptions/invoices/${invoiceId}/proof`, fd, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  await loadSubscription()
  msg.value = 'Bukti transfer berhasil diunggah. Menunggu persetujuan Admin KiosHub.'
}
</script>

<template>
  <div class="space-y-6">
    <Alert v-if="msg" variant="success">{{ msg }}</Alert>
    <Alert v-if="errMsg" variant="destructive">{{ errMsg }}</Alert>

    <div v-if="loading" class="py-10 text-center text-sm text-muted-foreground">Memuat data langganan...</div>

    <template v-else-if="current">
      <!-- Pending Invoices Payment Box (Payment-First Add-On / Plan) -->
      <Card v-if="pendingInvoices.length > 0" class="border-amber-300 bg-amber-50/70 p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2 text-sm font-bold text-amber-950">
            <CreditCard class="h-4 w-4 text-amber-700" />
            <span>Tagihan Menunggu Pembayaran ({{ pendingInvoices.length }})</span>
          </div>
          <div class="flex items-center gap-2 text-xs">
            <span class="text-amber-900 font-medium">Metode:</span>
            <select
              v-model="payMethod"
              class="rounded-md border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
            >
              <option value="qris">QRIS Instan</option>
              <option value="bank_transfer">Transfer Bank</option>
            </select>
          </div>
        </div>

        <div class="space-y-2">
          <div
            v-for="inv in pendingInvoices"
            :key="inv.id"
            class="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white p-3 text-xs"
          >
            <div>
              <p class="font-mono font-bold text-slate-900">{{ inv.invoice_number }}</p>
              <p class="text-slate-600">
                Jenis: <strong>{{ inv.invoice_type === 'addon' ? 'Tambah Slot User' : inv.invoice_type }}</strong> · Nominal:
                <strong class="text-blue-600">{{ formatIDR(inv.amount) }}</strong>
              </p>
            </div>
            <div class="flex items-center gap-2">
              <Badge v-if="inv.status === 'waiting_verification'" variant="warning">
                Menunggu Verifikasi Admin
              </Badge>
              <label class="inline-flex cursor-pointer items-center gap-1 rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700">
                <Upload class="h-3.5 w-3.5" />
                {{ inv.proof_object_key ? 'Ganti Bukti Transfer' : 'Upload Bukti Transfer' }}
                <input type="file" accept="image/png,image/jpeg,application/pdf" class="hidden" @change="(e) => uploadProof(inv.id, e)" />
              </label>
            </div>
          </div>
        </div>
      </Card>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card class="p-6 space-y-4">
          <div class="flex items-start justify-between">
            <div>
              <p class="text-xs font-medium text-muted-foreground">Paket Aktif</p>
              <h2 class="mt-1 text-2xl font-bold">
                {{ current.plan_code === 'biasa' ? 'Paket Reguler (Biasa)' : current.plan_name }}
              </h2>
              <p class="mt-0.5 text-sm text-muted-foreground tabular-nums">
                {{ formatIDR(current.monthly_price) }} / bulan · s/d {{ formatDateTimeID(current.ends_at) }}
              </p>
            </div>
            <Badge :variant="isTrial ? 'secondary' : 'success'">
              {{ isTrial ? 'Trial 14 Hari' : current.status }}
            </Badge>
          </div>

          <div class="rounded-lg border border-border bg-slate-50 p-4 text-sm">
            <p class="font-medium tabular-nums">
              Kuota User Efektif:
              <strong class="text-foreground">{{ current.quota.active_users }} / {{ current.quota.effective_max_users }}</strong>
              user
            </p>
            <p class="mt-0.5 text-xs text-muted-foreground tabular-nums">
              <template v-if="isTrial">Batas Free Trial ({{ current.quota.base_max_users }} user)</template>
              <template v-else>Dasar Paket ({{ current.quota.base_max_users }}) + Add-On Aktif ({{ current.quota.addon_users }})</template>
            </p>
          </div>

          <!-- Custom Subdomain Picker during Payment / Upgrade -->
          <div class="rounded-lg border border-border bg-white p-3.5 space-y-2">
            <div class="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Globe class="h-3.5 w-3.5 text-primary" />
              <span>Subdomain Kios Anda (Berlaku Saat Pembelian / Perpanjangan)</span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <div class="flex flex-1 min-w-[200px] items-center overflow-hidden rounded-md border border-input bg-background">
                <input
                  v-model="desiredSubdomain"
                  type="text"
                  placeholder="namakios"
                  @input="
                    desiredSubdomain = desiredSubdomain.toLowerCase().replace(/[^a-z0-9-]/g, '');
                    subdomainAvailable = null;
                    subdomainCheckMsg = '';
                  "
                  class="h-9 flex-1 bg-transparent px-2.5 font-mono text-xs focus:outline-none"
                />
                <span class="border-l border-border bg-muted px-2.5 py-2 font-mono text-[11px] text-muted-foreground">
                  .kioshub.my.id
                </span>
              </div>
              <Button type="button" size="sm" variant="outline" :disabled="checkingSubdomain" @click="checkSubdomain">
                {{ checkingSubdomain ? 'Cek...' : 'Cek Subdomain' }}
              </Button>
            </div>
            <p
              v-if="subdomainCheckMsg"
              :class="[
                'text-[11px] font-medium',
                subdomainAvailable === true ? 'text-emerald-600' : 'text-rose-600',
              ]"
            >
              {{ subdomainCheckMsg }}
            </p>
          </div>

          <!-- Combined Extra User Stepper for 1-Bill Plan Purchase -->
          <div class="rounded-lg border border-border bg-slate-50 p-3.5 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p class="text-xs font-semibold text-foreground">Tambah User Sekaligus (Opsional)</p>
                <p class="text-[11px] text-muted-foreground">
                  Rp 15.000/user · Digabung jadi 1 pembayaran saat beli Reguler atau Premium.
                </p>
              </div>
              <div class="flex items-center gap-1.5">
                <Button type="button" size="sm" variant="outline" @click="extraUsers = Math.max(0, extraUsers - 1)">
                  <Minus class="h-3 w-3" />
                </Button>
                <span class="min-w-[58px] text-center text-xs font-bold tabular-nums">+{{ extraUsers }} user</span>
                <Button type="button" size="sm" variant="outline" @click="extraUsers = Math.min(50, extraUsers + 1)">
                  <Plus class="h-3 w-3" />
                </Button>
              </div>
            </div>
          </div>

          <!-- Action buttons: Trial/Expired can buy BOTH Reguler or Premium (1 combined payment) -->
          <div class="flex flex-wrap gap-2">
            <Button
              v-if="isTrialOrExpired"
              variant="outline"
              :disabled="busy"
              @click="switchPlan('biasa')"
            >
              Beli Paket Reguler ({{ formatIDR(49000 + extraUsers * 15000) }})
            </Button>
            <Button
              v-if="isTrialOrExpired || current.plan_code !== 'premium'"
              :disabled="busy"
              @click="switchPlan('premium')"
            >
              {{
                isTrialOrExpired
                  ? `Beli Paket Premium (${formatIDR(149000 + extraUsers * 15000)})`
                  : `Upgrade ke Premium (${formatIDR(149000 + extraUsers * 15000)})`
              }}
            </Button>
            <Button
              v-else
              variant="outline"
              :disabled="busy"
              @click="switchPlan('biasa')"
            >
              Pindah ke Paket Reguler ({{ formatIDR(49000 + extraUsers * 15000) }})
            </Button>
          </div>
        </Card>

        <!-- Add-On User Card: Locked on Trial, Payment-First on Paid Plans -->
        <Card class="p-6 space-y-4">
          <div class="flex items-start justify-between gap-2">
            <div>
              <p class="text-xs font-medium text-muted-foreground">Add-On Kuota Kasir</p>
              <h2 class="mt-1 text-xl font-bold">Tambah Slot User (Rp 15.000 / user / bulan)</h2>
              <p class="mt-1 text-sm text-muted-foreground">
                Slot user baru aktif setelah pembayaran tagihan Add-On dikonfirmasi.
              </p>
            </div>
            <Lock v-if="isTrial || auth.isSubscriptionExpired" class="h-5 w-5 shrink-0 text-amber-600" />
          </div>

          <Alert v-if="isTrial" variant="warning">
            Akun <strong>Free Trial</strong> dibatasi maksimal 3 user aktif dan tidak dapat membeli Add-On User. Silakan
            beli <strong>Paket Reguler</strong> atau <strong>Paket Premium</strong> di sebelah kiri
            untuk mendapatkan kuota user lebih besar (Anda juga dapat langsung menambahkan extra user dalam 1 pembayaran).
          </Alert>
          <Alert v-else-if="auth.isSubscriptionExpired" variant="destructive">
            Masa aktif paket habis. Perpanjang paket terlebih dahulu sebelum menambah slot user.
          </Alert>

          <div class="grid grid-cols-2 gap-3">
            <Button
              variant="outline"
              size="lg"
              :disabled="busy || isTrial || auth.isSubscriptionExpired"
              @click="createAddonInvoice(1)"
            >
              <UserPlus class="h-4 w-4" />
              +1 User (Rp 15rb)
            </Button>
            <Button
              size="lg"
              :disabled="busy || isTrial || auth.isSubscriptionExpired"
              @click="createAddonInvoice(5)"
            >
              <UserPlus class="h-4 w-4" />
              +5 User (Rp 75rb)
            </Button>
          </div>
        </Card>
      </div>

      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card v-for="p in plans" :key="p.id" class="flex flex-col justify-between p-5">
          <div>
            <div class="flex items-center justify-between">
              <h3 class="text-lg font-bold">
                {{ p.code === 'biasa' ? 'Paket Reguler (Biasa)' : p.name }}
              </h3>
              <Badge
                v-if="p.code === current.plan_code"
                :variant="isTrial ? 'secondary' : 'success'"
              >
                {{ isTrial ? 'Trial Aktif' : auth.isSubscriptionExpired ? 'Habis' : 'Aktif' }}
              </Badge>
            </div>
            <p class="mt-1 font-display text-2xl font-bold text-primary tabular-nums">
              {{ formatIDR(p.monthly_price) }}
              <span class="font-sans text-xs font-normal text-muted-foreground">/ bulan</span>
            </p>
            <ul class="mt-4 space-y-2 text-sm">
              <li class="flex items-center gap-2">
                <Check class="h-4 w-4 text-emerald-600" /> Maksimal {{ p.max_users }} User Dasar
              </li>
              <li class="flex items-center gap-2">
                <Check class="h-4 w-4 text-emerald-600" /> Kasir POS, Struk Thermal &amp; Struk PDF MinIO
              </li>
              <li class="flex items-center gap-2">
                <Check class="h-4 w-4 text-emerald-600" />
                {{
                  p.code === 'premium'
                    ? 'EOQ & ROP Otomatis, Kartu Stok, Supplier & PO'
                    : 'Dashboard Omzet & Tracking Stok Dasar'
                }}
              </li>
            </ul>
          </div>

          <div class="mt-5 pt-4 border-t border-border">
            <Button
              v-if="p.code === 'biasa'"
              :variant="current.plan_code === 'biasa' && !isTrialOrExpired ? 'outline' : 'default'"
              class="w-full"
              :disabled="busy"
              @click="switchPlan('biasa')"
            >
              {{
                isTrialOrExpired
                  ? `Beli Paket Reguler (${formatIDR(49000 + extraUsers * 15000)})`
                  : current.plan_code === 'biasa'
                    ? 'Perpanjang Paket Reguler'
                    : 'Pindah ke Paket Reguler'
              }}
            </Button>
            <Button
              v-else
              class="w-full"
              :disabled="busy"
              @click="switchPlan('premium')"
            >
              {{
                isTrialOrExpired
                  ? `Beli Paket Premium (${formatIDR(149000 + extraUsers * 15000)})`
                  : current.plan_code === 'premium'
                    ? 'Perpanjang Paket Premium'
                    : 'Upgrade ke Paket Premium'
              }}
            </Button>
          </div>
        </Card>
      </div>

      <Card class="p-5">
        <h3 class="mb-3 text-base font-bold">Riwayat Tagihan &amp; Add-On</h3>
        <Table>
          <thead>
            <tr class="border-b border-border text-left text-xs text-muted-foreground">
              <th class="pb-2">No. Invoice</th>
              <th class="pb-2">Jenis</th>
              <th class="pb-2">Nominal</th>
              <th class="pb-2">Status</th>
              <th class="pb-2">Tanggal</th>
              <th class="pb-2 text-right">Aksi / Bukti Bayar</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border text-sm">
            <tr v-if="current.invoices.length === 0">
              <td colspan="6" class="py-6 text-center text-muted-foreground">Belum ada tagihan tercatat.</td>
            </tr>
            <tr v-for="inv in current.invoices" :key="inv.id">
              <td class="py-2.5 font-mono text-xs font-medium">{{ inv.invoice_number }}</td>
              <td class="py-2.5">{{ inv.invoice_type }}</td>
              <td class="py-2.5 font-semibold tabular-nums">{{ formatIDR(inv.amount) }}</td>
              <td class="py-2.5">
                <Badge :variant="inv.status === 'paid' ? 'success' : 'warning'">{{ inv.status }}</Badge>
              </td>
              <td class="py-2.5 text-xs text-muted-foreground">{{ formatDateTimeID(inv.created_at) }}</td>
              <td class="py-2.5 text-right space-x-2">

                <label class="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border px-2.5 py-1 text-xs font-medium hover:bg-muted">
                  <Upload class="h-3.5 w-3.5" />
                  {{ inv.proof_object_key ? 'Ganti Bukti' : 'Upload Bukti' }}
                  <input type="file" accept="image/png,image/jpeg,application/pdf" class="hidden" @change="(e) => uploadProof(inv.id, e)" />
                </label>
              </td>
            </tr>
          </tbody>
        </Table>
      </Card>
    </template>
  </div>
</template>
