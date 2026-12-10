<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Check, Upload, UserPlus } from 'lucide-vue-next'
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

async function loadSubscription() {
  loading.value = true
  try {
    const [curRes, plansRes] = await Promise.all([
      api.get<SubscriptionCurrentResponse>('/subscriptions/current'),
      api.get<PlanSummary[]>('/subscriptions/plans'),
    ])
    current.value = curRes.data
    plans.value = plansRes.data
  } finally {
    loading.value = false
  }
}

onMounted(loadSubscription)

async function buyAddon(qty: number) {
  msg.value = ''
  errMsg.value = ''
  busy.value = true
  try {
    const res = await api.post<SubscriptionCurrentResponse>('/subscriptions/addons', {
      quantity: qty,
      payment_method: 'qris',
      auto_activate: true,
    })
    current.value = res.data
    await auth.fetchMe()
    msg.value = `Add-On +${qty} user berhasil diaktifkan! Kuota efektif sekarang ${res.data.quota.effective_max_users} user.`
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal membeli add-on user.').message
  } finally {
    busy.value = false
  }
}

async function switchPlan(code: 'biasa' | 'premium') {
  msg.value = ''
  errMsg.value = ''
  busy.value = true
  try {
    const res = await api.post<SubscriptionCurrentResponse>('/subscriptions/upgrade', {
      target_plan_code: code,
      payment_method: 'bank_transfer',
      auto_activate: true,
    })
    current.value = res.data
    await auth.fetchMe()
    msg.value = `Paket berhasil diperbarui ke ${res.data.plan_name}!`
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal mengubah paket.').message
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
}
</script>

<template>
  <div class="space-y-6">
    <Alert v-if="msg" variant="success">{{ msg }}</Alert>
    <Alert v-if="errMsg" variant="destructive">{{ errMsg }}</Alert>

    <div v-if="loading" class="py-10 text-center text-sm text-muted-foreground">Memuat data langganan...</div>

    <template v-else-if="current">
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card class="p-6 space-y-4">
          <div class="flex items-start justify-between">
            <div>
              <p class="text-xs font-medium text-muted-foreground">Paket Aktif</p>
              <h2 class="mt-1 text-2xl font-bold">{{ current.plan_name }}</h2>
              <p class="mt-0.5 text-sm text-muted-foreground tabular-nums">
                {{ formatIDR(current.monthly_price) }} / bulan · s/d {{ formatDateTimeID(current.ends_at) }}
              </p>
            </div>
            <Badge variant="success">{{ current.status }}</Badge>
          </div>

          <div class="rounded-lg border border-border bg-slate-50 p-4 text-sm">
            <p class="font-medium tabular-nums">
              Kuota User Efektif:
              <strong class="text-foreground">{{ current.quota.active_users }} / {{ current.quota.effective_max_users }}</strong>
              user
            </p>
            <p class="mt-0.5 text-xs text-muted-foreground tabular-nums">
              Dasar Paket ({{ current.quota.base_max_users }}) + Add-On Aktif ({{ current.quota.addon_users }})
            </p>
          </div>

          <div class="flex flex-wrap gap-2">
            <Button v-if="current.plan_code !== 'premium'" :disabled="busy" @click="switchPlan('premium')">
              Upgrade ke Paket Premium
            </Button>
            <Button v-else variant="outline" :disabled="busy" @click="switchPlan('biasa')">
              Pindah ke Paket Biasa
            </Button>
          </div>
        </Card>

        <Card class="p-6 space-y-4">
          <div>
            <p class="text-xs font-medium text-muted-foreground">Add-On Kuota Kasir</p>
            <h2 class="mt-1 text-xl font-bold">Tambah Slot User (Rp 15.000 / user / bulan)</h2>
            <p class="mt-1 text-sm text-muted-foreground">
              Tambah slot kasir tambahan sesuai kebutuhan toko tanpa harus mengganti paket utama.
            </p>
          </div>

          <div class="grid grid-cols-2 gap-3">
            <Button variant="outline" size="lg" :disabled="busy" @click="buyAddon(1)">
              <UserPlus class="h-4 w-4" />
              +1 User (Rp 15rb)
            </Button>
            <Button size="lg" :disabled="busy" @click="buyAddon(5)">
              <UserPlus class="h-4 w-4" />
              +5 User (Rp 75rb)
            </Button>
          </div>
        </Card>
      </div>

      <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Card v-for="p in plans" :key="p.id" class="p-5">
          <div class="flex items-center justify-between">
            <h3 class="text-lg font-bold">{{ p.name }}</h3>
            <Badge v-if="p.code === current.plan_code" variant="success">Aktif</Badge>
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
        </Card>
      </div>

      <Card class="overflow-hidden">
        <div class="border-b border-border px-5 py-3.5">
          <h3 class="text-sm font-bold">Riwayat Tagihan &amp; Add-On</h3>
        </div>
        <div v-if="current.invoices.length === 0" class="py-8 text-center text-sm text-muted-foreground">
          Belum ada tagihan tercatat.
        </div>
        <Table v-else>
          <thead>
            <tr class="border-b border-border bg-slate-50 text-left text-xs font-semibold text-muted-foreground">
              <th class="px-4 py-2.5">No. Invoice</th>
              <th class="px-4 py-2.5">Jenis</th>
              <th class="px-4 py-2.5">Tanggal</th>
              <th class="px-4 py-2.5 text-right">Nominal</th>
              <th class="px-4 py-2.5">Status</th>
              <th class="px-4 py-2.5 text-right">Bukti Bayar</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="inv in current.invoices" :key="inv.id">
              <td class="px-4 py-3 font-mono text-xs">{{ inv.invoice_number }}</td>
              <td class="px-4 py-3 text-xs font-medium uppercase">{{ inv.invoice_type }}</td>
              <td class="px-4 py-3 text-xs text-muted-foreground">{{ formatDateTimeID(inv.created_at) }}</td>
              <td class="px-4 py-3 text-right font-semibold tabular-nums">
                {{ formatIDR(inv.amount) }}
              </td>
              <td class="px-4 py-3">
                <Badge :variant="inv.status === 'paid' ? 'success' : 'warning'">{{ inv.status }}</Badge>
              </td>
              <td class="px-4 py-3 text-right">
                <label class="inline-flex cursor-pointer items-center gap-1 rounded border border-border px-2.5 py-1 text-xs hover:bg-muted">
                  <Upload class="h-3 w-3" />
                  <span>{{ inv.proof_object_key ? 'Ganti' : 'Upload' }}</span>
                  <input type="file" class="hidden" accept="image/*,application/pdf" @change="(e) => uploadProof(inv.id, e)" />
                </label>
              </td>
            </tr>
          </tbody>
        </Table>
      </Card>
    </template>
  </div>
</template>
