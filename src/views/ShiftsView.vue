<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { AlertTriangle, CheckCircle2, Clock, Lock, Wallet } from 'lucide-vue-next'
import Alert from '@/components/ui/Alert.vue'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Dialog from '@/components/ui/Dialog.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import { api, extractApiError } from '@/lib/api'
import { formatDateTimeID, formatIDR } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import type { CashierShiftItem } from '@/types/api'

const auth = useAuthStore()

const loading = ref(true)
const currentShift = ref<CashierShiftItem | null>(null)
const history = ref<CashierShiftItem[]>([])
const lastClosedSummary = ref<CashierShiftItem | null>(null)

const openingCashInput = ref('200000')
const openNotesInput = ref('')
const openingSubmit = ref(false)

const closeDialogOpen = ref(false)
const closingCashInput = ref('')
const closeNotesInput = ref('')
const closingSubmit = ref(false)

const errorMsg = ref('')
const successMsg = ref('')

async function loadShifts() {
  loading.value = true
  errorMsg.value = ''
  try {
    const [curRes, histRes] = await Promise.all([
      auth.hasPermission('pos.create')
        ? api.get<CashierShiftItem | null>('/shifts/current')
        : Promise.resolve({ data: null }),
      api.get<CashierShiftItem[]>('/shifts/history'),
    ])
    currentShift.value = curRes.data
    history.value = histRes.data
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal memuat data shift kasir.').message
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void loadShifts()
})

async function handleOpenShift() {
  errorMsg.value = ''
  successMsg.value = ''
  const openingCash = Math.max(0, Number(openingCashInput.value) || 0)
  openingSubmit.value = true
  try {
    const res = await api.post<CashierShiftItem>('/shifts/open', {
      opening_cash: openingCash,
      notes: openNotesInput.value.trim() || null,
    })
    currentShift.value = res.data
    lastClosedSummary.value = null
    openNotesInput.value = ''
    successMsg.value = `Shift berhasil dibuka dengan modal awal ${formatIDR(openingCash)}.`
    await loadShifts()
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal membuka shift kasir.').message
  } finally {
    openingSubmit.value = false
  }
}

function openCloseModal() {
  errorMsg.value = ''
  closingCashInput.value = ''
  closeNotesInput.value = ''
  closeDialogOpen.value = true
}

async function handleCloseShift() {
  errorMsg.value = ''
  successMsg.value = ''
  if (closingCashInput.value === '' || Number(closingCashInput.value) < 0) {
    errorMsg.value = 'Masukkan nominal uang fisik hasil hitung laci terlebih dahulu.'
    return
  }

  const actualCash = Math.max(0, Number(closingCashInput.value) || 0)
  closingSubmit.value = true
  try {
    const res = await api.post<CashierShiftItem>('/shifts/close', {
      closing_cash_actual: actualCash,
      notes: closeNotesInput.value.trim() || null,
    })
    lastClosedSummary.value = res.data
    currentShift.value = null
    closeDialogOpen.value = false
    successMsg.value = 'Shift kasir berhasil ditutup dan direkonsiliasi.'
    await loadShifts()
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal menutup shift kasir.').message
  } finally {
    closingSubmit.value = false
  }
}

function diffBadgeClass(diff: number | null) {
  if (diff === null) return 'border-slate-200 bg-slate-50 text-slate-600'
  if (Math.abs(diff) < 1) return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  if (diff < 0) return 'border-rose-200 bg-rose-50 text-rose-700'
  return 'border-blue-200 bg-blue-50 text-blue-700'
}

function formatDiff(diff: number | null) {
  if (diff === null) return '-'
  if (Math.abs(diff) < 1) return 'Pas (Rp 0)'
  if (diff > 0) return `+${formatIDR(diff)} (Lebih)`
  return `-${formatIDR(Math.abs(diff))} (Kurang)`
}
</script>

<template>
  <div class="space-y-6">
    <Alert v-if="errorMsg" variant="destructive">
      {{ errorMsg }}
    </Alert>
    <Alert v-if="successMsg" variant="success">
      {{ successMsg }}
    </Alert>

    <!-- Active Shift / Open Shift Card -->
    <Card v-if="auth.hasPermission('pos.create')" class="p-5">
      <div v-if="loading" class="h-24 animate-pulse rounded-lg bg-muted/60" />

      <div v-else-if="currentShift" class="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div class="space-y-1.5">
          <div class="flex items-center gap-2">
            <span class="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 class="h-3.5 w-3.5" />
              Shift Sedang Berjalan
            </span>
            <span class="text-xs text-muted-foreground">
              Dibuka {{ formatDateTimeID(currentShift.opened_at) }}
            </span>
          </div>
          <h2 class="font-display text-lg font-bold">
            Kasir: {{ currentShift.cashier_name }}
          </h2>
          <div class="flex flex-wrap gap-4 text-sm text-muted-foreground">
            <span>
              Modal Awal Laci:
              <strong class="text-foreground tabular-nums">{{ formatIDR(currentShift.opening_cash) }}</strong>
            </span>
            <span>
              Transaksi Tercatat:
              <strong class="text-foreground tabular-nums">{{ currentShift.transaction_count }} nota</strong>
            </span>
            <span class="inline-flex items-center gap-1 text-xs text-amber-700">
              <Lock class="h-3.5 w-3.5" />
              Mode Blind Close: total sistem baru tampil setelah laci dihitung
            </span>
          </div>
        </div>

        <div class="flex items-center gap-2.5">
          <router-link to="/pos">
            <Button variant="outline">Ke Kasir (POS)</Button>
          </router-link>
          <Button variant="destructive" @click="openCloseModal">
            <Clock class="h-4 w-4" />
            Tutup Shift &amp; Hitung Laci
          </Button>
        </div>
      </div>

      <div v-else class="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-end">
        <div class="space-y-1 lg:col-span-5">
          <div class="flex items-center gap-2 text-primary">
            <Wallet class="h-4 w-4" />
            <span class="text-xs font-semibold uppercase tracking-wide">Buka Shift Laci Kasir</span>
          </div>
          <h2 class="font-display text-lg font-bold">Mulai Shift Kasir Baru</h2>
          <p class="text-xs text-muted-foreground">
            Catat uang modal awal di laci sebelum melayani pelanggan agar selisih kas akhir shift otomatis terekonsiliasi.
          </p>
        </div>

        <div class="space-y-1.5 lg:col-span-3">
          <Label for="openingCash">Modal Awal Laci (Rp)</Label>
          <Input
            id="openingCash"
            v-model="openingCashInput"
            type="number"
            min="0"
            class="tabular-nums"
            placeholder="200000"
          />
        </div>

        <div class="space-y-1.5 lg:col-span-2">
          <Label for="openNotes">Catatan Shift</Label>
          <Input id="openNotes" v-model="openNotesInput" placeholder="Shift Pagi" />
        </div>

        <div class="lg:col-span-2">
          <Button class="w-full" :disabled="openingSubmit" @click="handleOpenShift">
            {{ openingSubmit ? 'Membuka...' : 'Buka Shift' }}
          </Button>
        </div>
      </div>
    </Card>

    <!-- Last Closed Reconciliation Summary -->
    <Card v-if="lastClosedSummary" class="border-emerald-200 bg-emerald-50/40 p-5">
      <div class="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-200/70 pb-3">
        <div>
          <h3 class="font-display text-base font-bold text-foreground">
            Hasil Rekonsiliasi Tutup Shift (Blind Close)
          </h3>
          <p class="text-xs text-muted-foreground">
            {{ lastClosedSummary.cashier_name }} &middot; Ditutup {{ formatDateTimeID(lastClosedSummary.closed_at || '') }}
          </p>
        </div>
        <span
          :class="[
            'inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-bold tabular-nums',
            diffBadgeClass(lastClosedSummary.cash_difference),
          ]"
        >
          Selisih: {{ formatDiff(lastClosedSummary.cash_difference) }}
        </span>
      </div>

      <div class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div class="rounded-lg border border-border bg-card p-3">
          <p class="text-[11px] text-muted-foreground">Modal Awal</p>
          <p class="mt-1 text-sm font-bold tabular-nums">{{ formatIDR(lastClosedSummary.opening_cash) }}</p>
        </div>
        <div class="rounded-lg border border-border bg-card p-3">
          <p class="text-[11px] text-muted-foreground">Penjualan Tunai</p>
          <p class="mt-1 text-sm font-bold tabular-nums">{{ formatIDR(lastClosedSummary.total_cash_sales) }}</p>
        </div>
        <div class="rounded-lg border border-border bg-card p-3">
          <p class="text-[11px] text-muted-foreground">Cicilan Kasbon Tunai</p>
          <p class="mt-1 text-sm font-bold tabular-nums">{{ formatIDR(lastClosedSummary.total_kasbon_cash_collected) }}</p>
        </div>
        <div class="rounded-lg border border-border bg-card p-3">
          <p class="text-[11px] text-muted-foreground">QRIS / Transfer</p>
          <p class="mt-1 text-sm font-bold tabular-nums">{{ formatIDR(lastClosedSummary.total_non_cash_sales) }}</p>
        </div>
        <div class="rounded-lg border border-border bg-card p-3">
          <p class="text-[11px] text-muted-foreground">Seharusnya di Laci</p>
          <p class="mt-1 text-sm font-bold text-primary tabular-nums">
            {{ formatIDR(lastClosedSummary.expected_cash || 0) }}
          </p>
        </div>
        <div class="rounded-lg border border-border bg-card p-3">
          <p class="text-[11px] text-muted-foreground">Uang Fisik Kasir</p>
          <p class="mt-1 text-sm font-bold tabular-nums">
            {{ formatIDR(lastClosedSummary.closing_cash_actual || 0) }}
          </p>
        </div>
      </div>
    </Card>

    <!-- Shift History Table -->
    <Card class="overflow-hidden">
      <div class="flex items-center justify-between border-b border-border px-5 py-4">
        <div>
          <h3 class="font-display text-base font-bold">Riwayat Shift &amp; Selisih Kas</h3>
          <p class="text-xs text-muted-foreground">
            Audit keluar-masuk uang laci kasir setiap pergantian shift.
          </p>
        </div>
        <Badge variant="outline">{{ history.length }} shift</Badge>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="border-b border-border bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th class="px-4 py-3 font-semibold">Kasir</th>
              <th class="px-4 py-3 font-semibold">Waktu Shift</th>
              <th class="px-4 py-3 font-semibold">Status</th>
              <th class="px-4 py-3 text-right font-semibold">Modal Awal</th>
              <th class="px-4 py-3 text-right font-semibold">Tunai + Kasbon</th>
              <th class="px-4 py-3 text-right font-semibold">Non-Tunai</th>
              <th class="px-4 py-3 text-right font-semibold">Ekspektasi Laci</th>
              <th class="px-4 py-3 text-right font-semibold">Fisik Laci</th>
              <th class="px-4 py-3 text-right font-semibold">Selisih</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-if="!loading && history.length === 0">
              <td colspan="9" class="px-4 py-10 text-center text-xs text-muted-foreground">
                Belum ada riwayat shift kasir.
              </td>
            </tr>
            <tr v-for="s in history" :key="s.id" class="hover:bg-muted/20">
              <td class="px-4 py-3">
                <p class="font-semibold text-foreground">{{ s.cashier_name }}</p>
                <p class="text-xs text-muted-foreground">{{ s.transaction_count }} transaksi</p>
              </td>
              <td class="px-4 py-3 text-xs text-muted-foreground">
                <div>Buka: {{ formatDateTimeID(s.opened_at) }}</div>
                <div v-if="s.closed_at">Tutup: {{ formatDateTimeID(s.closed_at) }}</div>
              </td>
              <td class="px-4 py-3">
                <Badge :variant="s.status === 'open' ? 'default' : 'outline'">
                  {{ s.status === 'open' ? 'Aktif' : 'Selesai' }}
                </Badge>
              </td>
              <td class="px-4 py-3 text-right tabular-nums">{{ formatIDR(s.opening_cash) }}</td>
              <td class="px-4 py-3 text-right tabular-nums">
                {{ s.status === 'open' ? '-' : formatIDR(s.total_cash_sales + s.total_kasbon_cash_collected) }}
              </td>
              <td class="px-4 py-3 text-right tabular-nums">
                {{ s.status === 'open' ? '-' : formatIDR(s.total_non_cash_sales) }}
              </td>
              <td class="px-4 py-3 text-right font-medium tabular-nums">
                {{ s.expected_cash !== null ? formatIDR(s.expected_cash) : '-' }}
              </td>
              <td class="px-4 py-3 text-right font-medium tabular-nums">
                {{ s.closing_cash_actual !== null ? formatIDR(s.closing_cash_actual) : '-' }}
              </td>
              <td class="px-4 py-3 text-right">
                <span
                  v-if="s.status === 'closed'"
                  :class="[
                    'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold tabular-nums',
                    diffBadgeClass(s.cash_difference),
                  ]"
                >
                  {{ formatDiff(s.cash_difference) }}
                </span>
                <span v-else class="text-xs text-muted-foreground">-</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Card>

    <!-- Blind Close Modal -->
    <Dialog
      :open="closeDialogOpen"
      @update:open="(v) => (closeDialogOpen = v)"
      title="Tutup Shift (Blind Close)"
      description="Hitung seluruh uang tunai fisik di laci kasir terlebih dahulu sebelum sistem membuka angka ekspektasi."
    >
      <div class="space-y-4">
        <div class="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
          <AlertTriangle class="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>
            Masukkan total uang tunai fisik yang ada di laci saat ini (termasuk uang modal awal). Selisih kas akan otomatis dicatat ke Audit Log Pemilik Toko.
          </span>
        </div>

        <div class="space-y-1.5">
          <Label for="closingCashActual">Total Uang Tunai Fisik di Laci (Rp) *</Label>
          <Input
            id="closingCashActual"
            v-model="closingCashInput"
            type="number"
            min="0"
            class="text-base font-bold tabular-nums"
            placeholder="Contoh: 850000"
          />
        </div>

        <div class="space-y-1.5">
          <Label for="closeNotes">Catatan Tutup Shift (Opsional)</Label>
          <Input
            id="closeNotes"
            v-model="closeNotesInput"
            placeholder="Contoh: Uang kembalian pas / setor brankas"
          />
        </div>

        <Alert v-if="errorMsg" variant="destructive">{{ errorMsg }}</Alert>

        <div class="flex justify-end gap-2 pt-2">
          <Button variant="outline" @click="closeDialogOpen = false">Batal</Button>
          <Button variant="destructive" :disabled="closingSubmit" @click="handleCloseShift">
            {{ closingSubmit ? 'Menyimpan...' : 'Konfirmasi Tutup Shift' }}
          </Button>
        </div>
      </div>
    </Dialog>
  </div>
</template>
