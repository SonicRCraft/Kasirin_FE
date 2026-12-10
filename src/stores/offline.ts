import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '@/lib/api'
import {
  enqueueOfflineTransaction,
  listPendingTransactions,
  removePendingTransaction,
  updatePendingTransaction,
  type PendingOfflineTransaction,
} from '@/lib/offlineDb'
import type { TransactionRecord } from '@/types/api'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

interface SyncItemResult {
  client_tx_id: string | null
  status: 'synced' | 'already_synced' | 'failed'
  error_code: string | null
  error_message: string | null
  transaction: TransactionRecord | null
}

interface SyncResponse {
  synced_count: number
  already_synced_count: number
  failed_count: number
  results: SyncItemResult[]
}

export const useOfflineStore = defineStore('offline', () => {
  const isOnline = ref(typeof navigator !== 'undefined' ? navigator.onLine : true)
  const pendingItems = ref<PendingOfflineTransaction[]>([])
  const syncing = ref(false)
  const lastSyncMessage = ref('')
  const installPromptEvent = ref<BeforeInstallPromptEvent | null>(null)
  const listenersBound = ref(false)
  const activeTenantId = ref<string | null>(null)

  const pendingCount = computed(() => pendingItems.value.length)
  const canInstallPwa = computed(() => installPromptEvent.value !== null)

  async function refreshPending(tenantId?: string) {
    const tid = tenantId || activeTenantId.value
    if (!tid) return
    activeTenantId.value = tid
    try {
      pendingItems.value = await listPendingTransactions(tid)
    } catch {
      pendingItems.value = []
    }
  }

  async function enqueue(entry: PendingOfflineTransaction) {
    activeTenantId.value = entry.tenant_id
    await enqueueOfflineTransaction(entry)
    await refreshPending(entry.tenant_id)
  }

  async function removeItem(clientTxId: string) {
    await removePendingTransaction(clientTxId)
    await refreshPending()
  }

  async function syncNow(tenantId?: string): Promise<SyncResponse | null> {
    const tid = tenantId || activeTenantId.value
    if (!tid || syncing.value || !isOnline.value) return null

    await refreshPending(tid)
    if (pendingItems.value.length === 0) return null

    syncing.value = true
    lastSyncMessage.value = ''
    try {
      const batch = pendingItems.value.slice(0, 50)
      const res = await api.post<SyncResponse>('/pos/transactions/sync', {
        transactions: batch.map((b) => b.payload),
      })

      for (const result of res.data.results) {
        if (!result.client_tx_id) continue
        if (result.status === 'synced' || result.status === 'already_synced') {
          await removePendingTransaction(result.client_tx_id)
        } else {
          const item = batch.find((b) => b.client_tx_id === result.client_tx_id)
          if (item) {
            await updatePendingTransaction({
              ...item,
              sync_status: 'failed',
              error_message: result.error_message || 'Gagal disinkronkan.',
            })
          }
        }
      }

      await refreshPending(tid)
      lastSyncMessage.value =
        `Sinkronisasi selesai: ${res.data.synced_count + res.data.already_synced_count} berhasil` +
        (res.data.failed_count > 0 ? `, ${res.data.failed_count} perlu perhatian.` : '.')
      return res.data
    } catch {
      lastSyncMessage.value = 'Belum dapat menghubungi server saat sinkronisasi.'
      return null
    } finally {
      syncing.value = false
    }
  }

  async function triggerInstall() {
    if (!installPromptEvent.value) return
    await installPromptEvent.value.prompt()
    await installPromptEvent.value.userChoice
    installPromptEvent.value = null
  }

  function initListeners(tenantId?: string) {
    if (tenantId) {
      activeTenantId.value = tenantId
      void refreshPending(tenantId)
    }
    if (listenersBound.value || typeof window === 'undefined') return
    listenersBound.value = true

    window.addEventListener('online', () => {
      isOnline.value = true
      if (activeTenantId.value) {
        void syncNow(activeTenantId.value)
      }
    })

    window.addEventListener('offline', () => {
      isOnline.value = false
    })

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault()
      installPromptEvent.value = e as BeforeInstallPromptEvent
    })

    window.addEventListener('appinstalled', () => {
      installPromptEvent.value = null
    })
  }

  return {
    isOnline,
    pendingItems,
    pendingCount,
    syncing,
    lastSyncMessage,
    canInstallPwa,
    refreshPending,
    enqueue,
    removeItem,
    syncNow,
    triggerInstall,
    initListeners,
  }
})
