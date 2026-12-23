<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { BookOpen, CheckCircle2, MessageCircle, Plus, Search, Wallet } from 'lucide-vue-next'
import Alert from '@/components/ui/Alert.vue'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Dialog from '@/components/ui/Dialog.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import { api, extractApiError } from '@/lib/api'
import { formatDateTimeID, formatIDR } from '@/lib/utils'
import type {
  KasbonRecordItem,
  KasbonSummaryResponse,
  KasbonWhatsappReminder,
} from '@/types/api'

const loading = ref(true)
const summary = ref<KasbonSummaryResponse>({
  total_unpaid_amount: 0,
  active_kasbon_count: 0,
  total_paid_amount: 0,
  items: [],
})

const statusFilter = ref<'open' | 'all' | 'paid'>('open')
const search = ref('')
const errorMsg = ref('')
const successMsg = ref('')

// Create manual kasbon modal
const createOpen = ref(false)
const createSubmitting = ref(false)
const formCustomerName = ref('')
const formCustomerPhone = ref('')
const formTotalAmount = ref('')
const formPaidAmount = ref('0')
const formDueDate = ref('')
const formNotes = ref('')

// Pay installment modal
const payOpen = ref(false)
const paySubmitting = ref(false)
const selectedKasbon = ref<KasbonRecordItem | null>(null)
const payAmountInput = ref('')
const payMethod = ref<'cash' | 'qris' | 'transfer'>('cash')
const payNotes = ref('')

const waLoadingId = ref<string | null>(null)

async function loadKasbon() {
  loading.value = true
  errorMsg.value = ''
  try {
    const res = await api.get<KasbonSummaryResponse>('/kasbon', {
      params: {
        status: statusFilter.value,
        search: search.value.trim() || undefined,
      },
    })
    summary.value = res.data
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal memuat buku kasbon.').message
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void loadKasbon()
})

function openCreateModal() {
  errorMsg.value = ''
  formCustomerName.value = ''
  formCustomerPhone.value = ''
  formTotalAmount.value = ''
  formPaidAmount.value = '0'
  formDueDate.value = ''
  formNotes.value = ''
  createOpen.value = true
}

async function handleCreateKasbon() {
  errorMsg.value = ''
  successMsg.value = ''
  const total = Number(formTotalAmount.value) || 0
  const paid = Math.max(0, Number(formPaidAmount.value) || 0)

  if (!formCustomerName.value.trim()) {
    errorMsg.value = 'Nama pelanggan wajib diisi.'
    return
  }
  if (total <= 0) {
    errorMsg.value = 'Nominal kasbon harus lebih dari 0.'
    return
  }
  if (paid > total) {
    errorMsg.value = 'Uang muka tidak boleh melebihi total kasbon.'
    return
  }

  createSubmitting.value = true
  try {
    await api.post('/kasbon', {
      customer_name: formCustomerName.value.trim(),
      customer_phone: formCustomerPhone.value.trim() || null,
      total_amount: total,
      paid_amount: paid,
      due_date: formDueDate.value || null,
      notes: formNotes.value.trim() || null,
    })
    createOpen.value = false
    successMsg.value = `Kasbon atas nama ${formCustomerName.value.trim()} berhasil dicatat.`
    await loadKasbon()
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal mencatat kasbon.').message
  } finally {
    createSubmitting.value = false
  }
}

function openPayModal(item: KasbonRecordItem) {
  errorMsg.value = ''
  selectedKasbon.value = item
  payAmountInput.value = String(item.remaining_amount)
  payMethod.value = 'cash'
  payNotes.value = ''
  payOpen.value = true
}

async function handlePayKasbon() {
  if (!selectedKasbon.value) return
  errorMsg.value = ''
  successMsg.value = ''
  const amount = Number(payAmountInput.value) || 0
  if (amount <= 0) {
    errorMsg.value = 'Nominal pembayaran harus lebih dari 0.'
    return
  }
  if (amount > selectedKasbon.value.remaining_amount) {
    errorMsg.value = 'Nominal pembayaran melebihi sisa piutang.'
    return
  }

  paySubmitting.value = true
  try {
    await api.post(`/kasbon/${selectedKasbon.value.id}/pay`, {
      amount,
      payment_method: payMethod.value,
      notes: payNotes.value.trim() || null,
    })
    payOpen.value = false
    successMsg.value = `Pembayaran ${formatIDR(amount)} untuk ${selectedKasbon.value.customer_name} berhasil dicatat.`
    await loadKasbon()
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal mencatat pembayaran kasbon.').message
  } finally {
    paySubmitting.value = false
  }
}

async function handleWhatsappReminder(item: KasbonRecordItem) {
  waLoadingId.value = item.id
  errorMsg.value = ''
  try {
    const res = await api.get<KasbonWhatsappReminder>(`/kasbon/${item.id}/whatsapp-reminder`)
    window.open(res.data.whatsapp_url, '_blank', 'noopener,noreferrer')
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal menyiapkan pesan WhatsApp.').message
  } finally {
    waLoadingId.value = null
  }
}

function statusBadge(status: string) {
  if (status === 'paid') return { label: 'Lunas', cls: 'border-emerald-200 bg-emerald-50 text-emerald-700' }
  if (status === 'partial') return { label: 'Cicil', cls: 'border-amber-200 bg-amber-50 text-amber-800' }
  return { label: 'Belum Lunas', cls: 'border-rose-200 bg-rose-50 text-rose-700' }
}
</script>

<template>
  <div class="space-y-6">
    <Alert v-if="errorMsg" variant="destructive">{{ errorMsg }}</Alert>
    <Alert v-if="successMsg" variant="success">{{ successMsg }}</Alert>

    <!-- KPI Cards -->
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
      <Card class="p-4">
        <div class="flex items-center justify-between">
          <span class="text-xs font-medium text-muted-foreground">Total Piutang Belum Lunas</span>
          <BookOpen class="h-4 w-4 text-rose-600" />
        </div>
        <p class="mt-2 font-display text-2xl font-bold text-rose-600 tabular-nums">
          {{ formatIDR(summary.total_unpaid_amount) }}
        </p>
      </Card>

      <Card class="p-4">
        <div class="flex items-center justify-between">
          <span class="text-xs font-medium text-muted-foreground">Catatan Kasbon Aktif</span>
          <Wallet class="h-4 w-4 text-amber-600" />
        </div>
        <p class="mt-2 font-display text-2xl font-bold tabular-nums">
          {{ summary.active_kasbon_count }} pelanggan
        </p>
      </Card>

      <Card class="p-4">
        <div class="flex items-center justify-between">
          <span class="text-xs font-medium text-muted-foreground">Total Sudah Terbayar</span>
          <CheckCircle2 class="h-4 w-4 text-emerald-600" />
        </div>
        <p class="mt-2 font-display text-2xl font-bold text-emerald-700 tabular-nums">
          {{ formatIDR(summary.total_paid_amount) }}
        </p>
      </Card>
    </div>

    <!-- Filter & Actions -->
    <Card class="p-4">
      <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex flex-1 flex-wrap items-center gap-2">
          <div class="relative w-full sm:w-64">
            <Search class="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input
              v-model="search"
              class="pl-9"
              placeholder="Cari nama / no. HP pelanggan..."
              @keydown.enter.prevent="loadKasbon"
            />
          </div>
          <div class="flex gap-1.5">
            <Button
              size="sm"
              :variant="statusFilter === 'open' ? 'default' : 'outline'"
              @click="statusFilter = 'open'; loadKasbon()"
            >
              Belum Lunas
            </Button>
            <Button
              size="sm"
              :variant="statusFilter === 'all' ? 'default' : 'outline'"
              @click="statusFilter = 'all'; loadKasbon()"
            >
              Semua
            </Button>
            <Button
              size="sm"
              :variant="statusFilter === 'paid' ? 'default' : 'outline'"
              @click="statusFilter = 'paid'; loadKasbon()"
            >
              Lunas
            </Button>
          </div>
        </div>

        <Button @click="openCreateModal">
          <Plus class="h-4 w-4" />
          Catat Kasbon Manual
        </Button>
      </div>
    </Card>

    <!-- Kasbon Table -->
    <Card class="overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead class="border-b border-border bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th class="px-4 py-3 font-semibold">Pelanggan</th>
              <th class="px-4 py-3 font-semibold">Sumber / Nota</th>
              <th class="px-4 py-3 text-right font-semibold">Total</th>
              <th class="px-4 py-3 text-right font-semibold">Terbayar</th>
              <th class="px-4 py-3 text-right font-semibold">Sisa Tagihan</th>
              <th class="px-4 py-3 font-semibold">Jatuh Tempo</th>
              <th class="px-4 py-3 font-semibold">Status</th>
              <th class="px-4 py-3 text-right font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-if="!loading && summary.items.length === 0">
              <td colspan="8" class="px-4 py-10 text-center text-xs text-muted-foreground">
                Tidak ada catatan kasbon pada filter ini.
              </td>
            </tr>
            <tr v-for="item in summary.items" :key="item.id" class="hover:bg-muted/20">
              <td class="px-4 py-3">
                <p class="font-semibold text-foreground">{{ item.customer_name }}</p>
                <p class="text-xs text-muted-foreground">{{ item.customer_phone || 'Tanpa no. HP' }}</p>
              </td>
              <td class="px-4 py-3 text-xs">
                <p v-if="item.invoice_number" class="font-mono font-semibold text-primary">
                  {{ item.invoice_number }}
                </p>
                <p v-else class="text-muted-foreground">Catat Manual</p>
                <p class="text-[11px] text-muted-foreground">{{ formatDateTimeID(item.created_at) }}</p>
              </td>
              <td class="px-4 py-3 text-right tabular-nums">{{ formatIDR(item.total_amount) }}</td>
              <td class="px-4 py-3 text-right text-emerald-700 tabular-nums">
                {{ formatIDR(item.paid_amount) }}
              </td>
              <td class="px-4 py-3 text-right font-bold text-rose-600 tabular-nums">
                {{ formatIDR(item.remaining_amount) }}
              </td>
              <td class="px-4 py-3 text-xs text-muted-foreground">
                {{ item.due_date || '-' }}
              </td>
              <td class="px-4 py-3">
                <span
                  :class="[
                    'inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold',
                    statusBadge(item.status).cls,
                  ]"
                >
                  {{ statusBadge(item.status).label }}
                </span>
              </td>
              <td class="px-4 py-3">
                <div class="flex justify-end gap-1.5">
                  <Button
                    v-if="item.status !== 'paid'"
                    size="sm"
                    variant="outline"
                    class="border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                    :disabled="waLoadingId === item.id"
                    @click="handleWhatsappReminder(item)"
                  >
                    <MessageCircle class="h-3.5 w-3.5" />
                    Tagih WA
                  </Button>
                  <Button
                    v-if="item.status !== 'paid'"
                    size="sm"
                    @click="openPayModal(item)"
                  >
                    Bayar / Cicil
                  </Button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </Card>

    <!-- Create Manual Kasbon Modal -->
    <Dialog
      :open="createOpen"
      @update:open="(v) => (createOpen = v)"
      title="Catat Kasbon Pelanggan"
      description="Catat piutang baru di luar transaksi kasir POS."
    >
      <div class="space-y-3.5">
        <div class="space-y-1">
          <Label for="kName">Nama Pelanggan *</Label>
          <Input id="kName" v-model="formCustomerName" placeholder="Contoh: Bu Siti / Warung Pak Budi" />
        </div>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div class="space-y-1">
            <Label for="kPhone">No. WhatsApp</Label>
            <Input id="kPhone" v-model="formCustomerPhone" placeholder="08123456789" />
          </div>
          <div class="space-y-1">
            <Label for="kDue">Jatuh Tempo</Label>
            <Input id="kDue" v-model="formDueDate" type="date" />
          </div>
        </div>
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div class="space-y-1">
            <Label for="kTotal">Total Tagihan (Rp) *</Label>
            <Input id="kTotal" v-model="formTotalAmount" type="number" min="1" class="tabular-nums" />
          </div>
          <div class="space-y-1">
            <Label for="kPaid">Uang Muka / DP (Rp)</Label>
            <Input id="kPaid" v-model="formPaidAmount" type="number" min="0" class="tabular-nums" />
          </div>
        </div>
        <div class="space-y-1">
          <Label for="kNotes">Catatan</Label>
          <Input id="kNotes" v-model="formNotes" placeholder="Contoh: Ambil beras 5kg & minyak 2L" />
        </div>

        <Alert v-if="errorMsg" variant="destructive">{{ errorMsg }}</Alert>

        <div class="flex justify-end gap-2 pt-2">
          <Button variant="outline" @click="createOpen = false">Batal</Button>
          <Button :disabled="createSubmitting" @click="handleCreateKasbon">
            {{ createSubmitting ? 'Menyimpan...' : 'Simpan Kasbon' }}
          </Button>
        </div>
      </div>
    </Dialog>

    <!-- Pay Kasbon Modal -->
    <Dialog
      :open="payOpen"
      @update:open="(v) => (payOpen = v)"
      title="Catat Pembayaran Kasbon"
      :description="selectedKasbon ? `Pelanggan: ${selectedKasbon.customer_name}` : ''"
    >
      <div v-if="selectedKasbon" class="space-y-4">
        <div class="rounded-lg border border-border bg-slate-50 p-3 text-sm">
          <div class="flex justify-between">
            <span class="text-muted-foreground">Total Tagihan</span>
            <span class="font-medium tabular-nums">{{ formatIDR(selectedKasbon.total_amount) }}</span>
          </div>
          <div class="mt-1 flex justify-between">
            <span class="text-muted-foreground">Sudah Dibayar</span>
            <span class="font-medium text-emerald-700 tabular-nums">{{ formatIDR(selectedKasbon.paid_amount) }}</span>
          </div>
          <div class="mt-1.5 flex justify-between border-t border-border pt-1.5 font-bold">
            <span>Sisa Tagihan</span>
            <span class="text-rose-600 tabular-nums">{{ formatIDR(selectedKasbon.remaining_amount) }}</span>
          </div>
        </div>

        <div class="space-y-1.5">
          <div class="flex items-center justify-between">
            <Label for="payAmt">Nominal Bayar (Rp) *</Label>
            <button
              type="button"
              class="text-xs font-semibold text-primary hover:underline"
              @click="payAmountInput = String(selectedKasbon.remaining_amount)"
            >
              Lunasi Sisa
            </button>
          </div>
          <Input id="payAmt" v-model="payAmountInput" type="number" min="1" class="tabular-nums" />
        </div>

        <div class="space-y-1.5">
          <Label>Metode Pembayaran</Label>
          <div class="grid grid-cols-3 gap-2">
            <Button :variant="payMethod === 'cash' ? 'default' : 'outline'" @click="payMethod = 'cash'">
              Tunai
            </Button>
            <Button :variant="payMethod === 'qris' ? 'default' : 'outline'" @click="payMethod = 'qris'">
              QRIS
            </Button>
            <Button :variant="payMethod === 'transfer' ? 'default' : 'outline'" @click="payMethod = 'transfer'">
              Transfer
            </Button>
          </div>
        </div>

        <div class="space-y-1">
          <Label for="payNotes">Catatan (Opsional)</Label>
          <Input id="payNotes" v-model="payNotes" placeholder="Contoh: Cicilan ke-1" />
        </div>

        <div v-if="selectedKasbon.payments.length > 0" class="space-y-1.5 border-t border-border pt-3">
          <p class="text-xs font-semibold text-muted-foreground">Riwayat Cicilan</p>
          <div class="max-h-28 space-y-1 overflow-y-auto text-xs">
            <div
              v-for="p in selectedKasbon.payments"
              :key="p.id"
              class="flex justify-between rounded bg-muted/40 px-2.5 py-1.5"
            >
              <span>{{ formatDateTimeID(p.paid_at) }} ({{ p.payment_method.toUpperCase() }})</span>
              <span class="font-semibold text-emerald-700 tabular-nums">{{ formatIDR(p.amount) }}</span>
            </div>
          </div>
        </div>

        <Alert v-if="errorMsg" variant="destructive">{{ errorMsg }}</Alert>

        <div class="flex justify-end gap-2 pt-1">
          <Button variant="outline" @click="payOpen = false">Batal</Button>
          <Button :disabled="paySubmitting" @click="handlePayKasbon">
            {{ paySubmitting ? 'Menyimpan...' : 'Simpan Pembayaran' }}
          </Button>
        </div>
      </div>
    </Dialog>
  </div>
</template>
