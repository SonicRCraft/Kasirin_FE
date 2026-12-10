<script setup lang="ts">
import { RefreshCw, Trash2, WifiOff } from 'lucide-vue-next'
import Alert from '@/components/ui/Alert.vue'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Dialog from '@/components/ui/Dialog.vue'
import { formatDateTimeID, formatIDR } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import { useOfflineStore } from '@/stores/offline'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ 'update:open': [value: boolean]; synced: [] }>()

const auth = useAuthStore()
const offline = useOfflineStore()

async function handleSyncNow() {
  const res = await offline.syncNow(auth.me?.tenant.id)
  if (res && (res.synced_count > 0 || res.already_synced_count > 0)) {
    emit('synced')
  }
}

async function handleRemove(clientTxId: string) {
  if (!confirm('Hapus transaksi offline ini dari antrean?')) return
  await offline.removeItem(clientTxId)
}
</script>

<template>
  <Dialog
    :open="props.open"
    @update:open="(v) => emit('update:open', v)"
    title="Antrean Transaksi Offline"
    description="Transaksi yang dicatat saat internet terputus akan otomatis dikirim begitu koneksi pulih."
    class="max-w-xl"
  >
    <div class="space-y-4">
      <div class="flex items-center justify-between rounded-lg border border-border bg-slate-50 px-3.5 py-2.5 text-xs">
        <span class="font-medium text-foreground">
          Status Koneksi:
          <strong :class="offline.isOnline ? 'text-emerald-600' : 'text-amber-600'">
            {{ offline.isOnline ? 'Online' : 'Offline' }}
          </strong>
        </span>
        <Button
          size="sm"
          :disabled="!offline.isOnline || offline.syncing || offline.pendingCount === 0"
          @click="handleSyncNow"
        >
          <RefreshCw class="h-3.5 w-3.5" :class="{ 'animate-spin': offline.syncing }" />
          {{ offline.syncing ? 'Menyinkronkan...' : 'Sinkronkan Sekarang' }}
        </Button>
      </div>

      <Alert v-if="offline.lastSyncMessage" variant="default">
        {{ offline.lastSyncMessage }}
      </Alert>

      <div
        v-if="offline.pendingItems.length === 0"
        class="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted-foreground"
      >
        <WifiOff class="mx-auto mb-2 h-5 w-5 text-slate-400" />
        Tidak ada transaksi offline yang menunggu sinkronisasi.
      </div>

      <div v-else class="max-h-[50vh] space-y-2.5 overflow-y-auto pr-1">
        <div
          v-for="item in offline.pendingItems"
          :key="item.client_tx_id"
          class="flex items-start justify-between gap-3 rounded-lg border border-border p-3"
        >
          <div class="min-w-0 flex-1 space-y-1">
            <div class="flex items-center gap-2">
              <span class="font-mono text-xs font-semibold">
                {{ item.local_receipt.invoice_number }}
              </span>
              <Badge :variant="item.sync_status === 'failed' ? 'destructive' : 'warning'">
                {{ item.sync_status === 'failed' ? 'Gagal Sync' : 'Menunggu' }}
              </Badge>
            </div>
            <p class="text-xs text-muted-foreground">
              {{ formatDateTimeID(item.created_at) }} ·
              {{ item.local_receipt.items.length }} produk ·
              <strong class="text-foreground tabular-nums">
                {{ formatIDR(item.local_receipt.total_amount) }}
              </strong>
            </p>
            <p v-if="item.error_message" class="text-xs text-red-600">
              {{ item.error_message }}
            </p>
          </div>

          <Button
            size="icon"
            variant="ghost"
            class="h-8 w-8 shrink-0 text-destructive"
            title="Hapus dari antrean"
            @click="handleRemove(item.client_tx_id)"
          >
            <Trash2 class="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  </Dialog>
</template>
