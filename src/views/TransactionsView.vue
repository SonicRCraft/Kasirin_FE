<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Ban, Printer, Search } from 'lucide-vue-next'
import Alert from '@/components/ui/Alert.vue'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Input from '@/components/ui/Input.vue'
import Table from '@/components/ui/Table.vue'
import ReceiptModal from '@/components/ReceiptModal.vue'
import { api, extractApiError } from '@/lib/api'
import { formatDateTimeID, formatIDR } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import type { TransactionRecord } from '@/types/api'

const auth = useAuthStore()
const transactions = ref<TransactionRecord[]>([])
const search = ref('')
const loading = ref(true)
const errorMsg = ref('')

const receiptOpen = ref(false)
const selectedTx = ref<TransactionRecord | null>(null)

async function loadTransactions() {
  loading.value = true
  try {
    const res = await api.get<TransactionRecord[]>('/pos/transactions', {
      params: { search: search.value || undefined },
    })
    transactions.value = res.data
  } finally {
    loading.value = false
  }
}

onMounted(loadTransactions)

function openReceipt(tx: TransactionRecord) {
  selectedTx.value = tx
  receiptOpen.value = true
}

async function handleVoid(tx: TransactionRecord) {
  if (!confirm(`Batalkan transaksi ${tx.invoice_number}? Stok produk akan dikembalikan.`)) return
  errorMsg.value = ''
  try {
    await api.post(`/pos/transactions/${tx.id}/void`, {
      reason: 'Dibatalkan oleh pemilik toko dari riwayat transaksi',
    })
    await loadTransactions()
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal membatalkan transaksi.').message
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="relative w-full max-w-sm">
        <Search class="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          v-model="search"
          class="pl-9"
          placeholder="Cari nomor struk (INV-...)"
          @keydown.enter.prevent="loadTransactions"
        />
      </div>
      <Button variant="outline" @click="loadTransactions">Muat Ulang</Button>
    </div>

    <Alert v-if="errorMsg" variant="destructive">{{ errorMsg }}</Alert>

    <Card class="overflow-hidden">
      <div v-if="loading" class="py-10 text-center text-sm text-muted-foreground">Memuat transaksi...</div>
      <div v-else-if="transactions.length === 0" class="py-10 text-center text-sm text-muted-foreground">
        Belum ada riwayat transaksi.
      </div>
      <Table v-else>
        <thead>
          <tr class="border-b border-border bg-slate-50 text-left text-xs font-semibold text-muted-foreground">
            <th class="px-4 py-3">No. Struk</th>
            <th class="px-4 py-3">Waktu</th>
            <th class="px-4 py-3">Kasir</th>
            <th class="px-4 py-3">Metode</th>
            <th class="px-4 py-3 text-right">Total</th>
            <th class="px-4 py-3">Status</th>
            <th class="px-4 py-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          <tr v-for="tx in transactions" :key="tx.id" class="hover:bg-slate-50/70">
            <td class="px-4 py-3 font-mono text-xs font-semibold">{{ tx.invoice_number }}</td>
            <td class="px-4 py-3 text-xs text-muted-foreground">{{ formatDateTimeID(tx.transacted_at) }}</td>
            <td class="px-4 py-3 text-sm">{{ tx.cashier_name }}</td>
            <td class="px-4 py-3 text-xs font-medium uppercase">{{ tx.payment_method }}</td>
            <td class="px-4 py-3 text-right font-semibold tabular-nums">
              {{ formatIDR(tx.total_amount) }}
            </td>
            <td class="px-4 py-3">
              <Badge :variant="tx.status === 'paid' ? 'success' : 'destructive'">
                {{ tx.status === 'paid' ? 'Lunas' : 'Void' }}
              </Badge>
            </td>
            <td class="px-4 py-3 text-right">
              <div class="inline-flex items-center gap-1.5">
                <Button size="sm" variant="outline" @click="openReceipt(tx)">
                  <Printer class="h-3.5 w-3.5" />
                  Struk
                </Button>
                <Button
                  v-if="auth.hasPermission('pos.void') && tx.status === 'paid'"
                  size="sm"
                  variant="ghost"
                  class="text-destructive"
                  @click="handleVoid(tx)"
                >
                  <Ban class="h-3.5 w-3.5" />
                </Button>
              </div>
            </td>
          </tr>
        </tbody>
      </Table>
    </Card>

    <ReceiptModal
      :open="receiptOpen"
      @update:open="(v) => (receiptOpen = v)"
      :transaction="selectedTx"
    />
  </div>
</template>
