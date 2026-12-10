<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { Download, MessageCircle, Printer } from 'lucide-vue-next'
import Alert from '@/components/ui/Alert.vue'
import Dialog from '@/components/ui/Dialog.vue'
import Button from '@/components/ui/Button.vue'
import ThermalReceipt from '@/components/ThermalReceipt.vue'
import { api, resolveBackendUrl } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import type { ReceiptUrlResponse, TransactionRecord } from '@/types/api'

const props = defineProps<{
  open: boolean
  transaction: TransactionRecord | null
}>()

const emit = defineEmits<{
  'update:open': [value: boolean]
}>()

const auth = useAuthStore()
const paperSize = ref<'58mm' | '80mm'>('80mm')
const receiptInfo = ref<ReceiptUrlResponse | null>(null)
const loadingUrl = ref(false)

const isOfflineReceipt = computed(() =>
  Boolean(props.transaction?.id.startsWith('offline-')),
)

watch(
  () => [props.open, props.transaction?.id],
  async ([isOpen, txId]) => {
    receiptInfo.value = null
    if (isOpen && txId && !String(txId).startsWith('offline-')) {
      await fetchReceiptUrl(String(txId))
    }
  },
)

async function fetchReceiptUrl(txId: string) {
  loadingUrl.value = true
  try {
    const res = await api.get<ReceiptUrlResponse>(`/pos/transactions/${txId}/receipt-url`)
    receiptInfo.value = res.data
  } catch {
    receiptInfo.value = null
  } finally {
    loadingUrl.value = false
  }
}

function handleThermalPrint() {
  window.print()
}

function handleDownloadPdf() {
  const url = receiptInfo.value?.proxy_url || props.transaction?.receipt_proxy_url
  if (!url) return
  window.open(resolveBackendUrl(url), '_blank', 'noopener')
}

function handleShareWhatsApp() {
  if (!props.transaction) return
  const text =
    receiptInfo.value?.whatsapp_share_text ||
    `Struk Belanja *${auth.me?.tenant.tenant_name || 'Kasirin'}*\nNo: ${props.transaction.invoice_number}`
  const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`
  window.open(waUrl, '_blank', 'noopener')
}
</script>

<template>
  <Dialog
    :open="props.open"
    @update:open="(v) => emit('update:open', v)"
    title="Struk Belanja"
    description="Cetak langsung ke printer thermal 58mm/80mm atau bagikan PDF ke WhatsApp."
    class="max-w-md"
  >
    <div v-if="props.transaction && auth.me" class="space-y-4">
      <Alert v-if="isOfflineReceipt" variant="warning">
        Transaksi dicatat secara <strong>Offline</strong>. Cetak thermal tetap langsung tersedia;
        arsip PDF MinIO &amp; link WhatsApp dibuat otomatis setelah sinkronisasi online.
      </Alert>

      <div class="flex items-center justify-center gap-2">
        <Button
          size="sm"
          :variant="paperSize === '58mm' ? 'default' : 'outline'"
          @click="paperSize = '58mm'"
        >
          Kertas 58mm
        </Button>
        <Button
          size="sm"
          :variant="paperSize === '80mm' ? 'default' : 'outline'"
          @click="paperSize = '80mm'"
        >
          Kertas 80mm
        </Button>
      </div>

      <div class="max-h-[48vh] overflow-y-auto rounded-lg bg-slate-100 p-3">
        <ThermalReceipt
          :tenant="auth.me.tenant"
          :transaction="props.transaction"
          :paper-size="paperSize"
          :show-logo="auth.isPremium"
        />
      </div>

      <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Button class="w-full" @click="handleThermalPrint">
          <Printer class="h-4 w-4" />
          Cetak
        </Button>
        <Button
          variant="outline"
          class="w-full"
          :disabled="isOfflineReceipt || loadingUrl || (!receiptInfo && !props.transaction.receipt_proxy_url)"
          @click="handleDownloadPdf"
        >
          <Download class="h-4 w-4" />
          PDF MinIO
        </Button>
        <Button
          variant="secondary"
          class="w-full bg-emerald-600 text-white hover:bg-emerald-700"
          :disabled="isOfflineReceipt || loadingUrl"
          @click="handleShareWhatsApp"
        >
          <MessageCircle class="h-4 w-4" />
          WhatsApp
        </Button>
      </div>
    </div>
  </Dialog>
</template>
