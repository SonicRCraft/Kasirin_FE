<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { Activity, Search } from 'lucide-vue-next'
import Alert from '@/components/ui/Alert.vue'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Input from '@/components/ui/Input.vue'
import Select from '@/components/ui/Select.vue'
import Table from '@/components/ui/Table.vue'
import { api, extractApiError } from '@/lib/api'
import { formatDateTimeID } from '@/lib/utils'
import type { AuditLogItem } from '@/types/api'

const items = ref<AuditLogItem[]>([])
const total = ref(0)
const filterModule = ref('')
const search = ref('')
const loading = ref(true)
const errMsg = ref('')

const MODULE_BADGES: Record<string, string> = {
  pos: 'Kasir POS',
  product: 'Produk',
  inventory: 'Inventori & PO',
  user: 'Manajemen User',
  billing: 'Langganan',
  tenant: 'Pengaturan Toko',
  auth: 'Akun',
}

async function loadLogs() {
  loading.value = true
  errMsg.value = ''
  try {
    const res = await api.get<{ items: AuditLogItem[]; total: number }>('/audit-logs', {
      params: {
        module: filterModule.value || undefined,
        search: search.value || undefined,
        limit: 100,
      },
    })
    items.value = res.data.items
    total.value = res.data.total
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal memuat audit log.').message
  } finally {
    loading.value = false
  }
}

onMounted(loadLogs)
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div class="flex items-center gap-2 text-sm text-muted-foreground">
        <Activity class="h-4 w-4 text-primary" />
        <span>
          Mencatat seluruh aktivitas Kasir, Admin Gudang, dan Owner (kecuali aktivitas login). Total:
          <strong class="text-foreground tabular-nums">{{ total }}</strong> kejadian.
        </span>
      </div>
      <Button variant="outline" @click="loadLogs">Segarkan</Button>
    </div>

    <div class="flex flex-wrap gap-3">
      <div class="relative w-full max-w-xs">
        <Search class="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          v-model="search"
          class="pl-9"
          placeholder="Cari nama staf atau ringkasan aksi..."
          @keydown.enter.prevent="loadLogs"
        />
      </div>

      <Select v-model="filterModule" class="max-w-xs" @update:model-value="loadLogs">
        <option value="">Semua Modul</option>
        <option value="pos">Kasir POS</option>
        <option value="product">Produk &amp; Kategori</option>
        <option value="inventory">Inventori, EOQ &amp; PO</option>
        <option value="user">Manajemen User</option>
        <option value="billing">Paket &amp; Add-On</option>
        <option value="tenant">Pengaturan Toko</option>
      </Select>
    </div>

    <Alert v-if="errMsg" variant="destructive">{{ errMsg }}</Alert>

    <Card class="overflow-hidden">
      <div v-if="loading" class="py-10 text-center text-sm text-muted-foreground">
        Memuat catatan aktivitas...
      </div>
      <div v-else-if="items.length === 0" class="py-10 text-center text-sm text-muted-foreground">
        Belum ada aktivitas tercatat.
      </div>
      <Table v-else>
        <thead>
          <tr class="border-b border-border bg-slate-50 text-left text-xs font-semibold text-muted-foreground">
            <th class="px-4 py-3">Waktu</th>
            <th class="px-4 py-3">Pelaku &amp; Peran</th>
            <th class="px-4 py-3">Modul</th>
            <th class="px-4 py-3">Aksi</th>
            <th class="px-4 py-3">Ringkasan Aktivitas</th>
            <th class="px-4 py-3">IP</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          <tr v-for="log in items" :key="log.id" class="hover:bg-slate-50/70">
            <td class="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
              {{ formatDateTimeID(log.created_at) }}
            </td>
            <td class="px-4 py-3">
              <p class="text-sm font-medium">{{ log.actor_name }}</p>
              <p class="text-xs text-muted-foreground capitalize">{{ log.actor_role.replace('_', ' ') }}</p>
            </td>
            <td class="px-4 py-3">
              <Badge variant="outline">{{ MODULE_BADGES[log.module] || log.module }}</Badge>
            </td>
            <td class="px-4 py-3 font-mono text-xs text-slate-600">{{ log.action }}</td>
            <td class="px-4 py-3 text-sm text-foreground">{{ log.summary }}</td>
            <td class="px-4 py-3 font-mono text-xs text-muted-foreground">{{ log.ip_address || '-' }}</td>
          </tr>
        </tbody>
      </Table>
    </Card>
  </div>
</template>
