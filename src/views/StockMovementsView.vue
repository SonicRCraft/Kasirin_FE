<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ClipboardCheck, Lock } from 'lucide-vue-next'
import Alert from '@/components/ui/Alert.vue'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import Select from '@/components/ui/Select.vue'
import Table from '@/components/ui/Table.vue'
import { api, extractApiError } from '@/lib/api'
import { formatDateTimeID } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import type { ProductItem, StockMovementItem } from '@/types/api'

const auth = useAuthStore()
const router = useRouter()

const activeTab = ref<'ledger' | 'opname'>('ledger')
const movements = ref<StockMovementItem[]>([])
const products = ref<ProductItem[]>([])
const filterProductId = ref('')
const filterType = ref('')
const loading = ref(true)
const msg = ref('')
const errMsg = ref('')

// Opname form
const opnameProductId = ref('')
const opnameActualStock = ref('0')
const opnameNotes = ref('')
const submittingOpname = ref(false)

const selectedOpnameProduct = computed(() =>
  products.value.find((p) => p.id === opnameProductId.value),
)
const opnameDelta = computed(() => {
  if (!selectedOpnameProduct.value) return 0
  return (Number(opnameActualStock.value) || 0) - selectedOpnameProduct.value.current_stock
})

const MOVEMENT_LABELS: Record<string, string> = {
  sale_out: 'Penjualan POS',
  purchase_in: 'Masuk PO',
  opname_adjustment: 'Stock Opname',
  void_return: 'Retur Void',
  initial_stock: 'Stok Awal',
}

async function loadData() {
  if (!auth.isPremium) {
    loading.value = false
    return
  }
  loading.value = true
  try {
    const [mvRes, prodRes] = await Promise.all([
      api.get<StockMovementItem[]>('/inventory/stock-movements', {
        params: {
          product_id: filterProductId.value || undefined,
          movement_type: filterType.value || undefined,
        },
      }),
      api.get<ProductItem[]>('/products'),
    ])
    movements.value = mvRes.data
    products.value = prodRes.data
    if (!opnameProductId.value && products.value.length > 0) {
      opnameProductId.value = products.value[0].id
      opnameActualStock.value = String(products.value[0].current_stock)
    }
  } finally {
    loading.value = false
  }
}

onMounted(loadData)

function onOpnameProductChange(pid: string) {
  opnameProductId.value = pid
  const found = products.value.find((p) => p.id === pid)
  if (found) {
    opnameActualStock.value = String(found.current_stock)
  }
}

async function submitOpname() {
  if (!opnameProductId.value) return
  msg.value = ''
  errMsg.value = ''
  submittingOpname.value = true
  try {
    await api.post('/inventory/stock-opname', {
      product_id: opnameProductId.value,
      actual_stock: Math.max(0, Number(opnameActualStock.value) || 0),
      notes: opnameNotes.value || null,
    })
    msg.value = 'Stock opname berhasil dicatat ke kartu stok.'
    opnameNotes.value = ''
    await loadData()
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal mencatat stock opname.').message
  } finally {
    submittingOpname.value = false
  }
}
</script>

<template>
  <div class="space-y-5">
    <Card v-if="!auth.isPremium" class="p-8 text-center space-y-4">
      <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
        <Lock class="h-6 w-6" />
      </div>
      <div class="mx-auto max-w-md space-y-1.5">
        <h2 class="text-lg font-bold">Kartu Stok &amp; Stock Opname Khusus Paket Premium</h2>
        <p class="text-sm text-muted-foreground">
          Lacak seluruh keluar-masuk barang dan penyesuaian stok fisik secara akurat pada Paket Premium.
        </p>
      </div>
      <Button @click="router.push('/subscription')">Lihat Paket Premium</Button>
    </Card>

    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex gap-2">
          <Button :variant="activeTab === 'ledger' ? 'default' : 'outline'" @click="activeTab = 'ledger'">
            Kartu Stok (Mutasi)
          </Button>
          <Button :variant="activeTab === 'opname' ? 'default' : 'outline'" @click="activeTab = 'opname'">
            Stock Opname
          </Button>
        </div>
      </div>

      <Alert v-if="msg" variant="success">{{ msg }}</Alert>
      <Alert v-if="errMsg" variant="destructive">{{ errMsg }}</Alert>

      <template v-if="activeTab === 'ledger'">
        <div class="flex flex-wrap gap-3">
          <Select v-model="filterProductId" class="max-w-xs" @update:model-value="loadData">
            <option value="">Semua Produk</option>
            <option v-for="p in products" :key="p.id" :value="p.id">{{ p.product_name }}</option>
          </Select>

          <Select v-model="filterType" class="max-w-xs" @update:model-value="loadData">
            <option value="">Semua Jenis Mutasi</option>
            <option value="sale_out">Penjualan POS</option>
            <option value="purchase_in">Masuk PO</option>
            <option value="opname_adjustment">Stock Opname</option>
            <option value="void_return">Retur Void</option>
            <option value="initial_stock">Stok Awal</option>
          </Select>
        </div>

        <Card class="overflow-hidden">
          <div v-if="loading" class="py-10 text-center text-sm text-muted-foreground">Memuat kartu stok...</div>
          <div v-else-if="movements.length === 0" class="py-10 text-center text-sm text-muted-foreground">
            Belum ada riwayat mutasi stok.
          </div>
          <Table v-else>
            <thead>
              <tr class="border-b border-border bg-slate-50 text-left text-xs font-semibold text-muted-foreground">
                <th class="px-4 py-3">Waktu</th>
                <th class="px-4 py-3">Produk</th>
                <th class="px-4 py-3">Jenis</th>
                <th class="px-4 py-3 text-right">Perubahan</th>
                <th class="px-4 py-3 text-right">Saldo</th>
                <th class="px-4 py-3">Oleh</th>
                <th class="px-4 py-3">Catatan</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border">
              <tr v-for="mv in movements" :key="mv.id" class="hover:bg-slate-50/70">
                <td class="px-4 py-3 text-xs text-muted-foreground">{{ formatDateTimeID(mv.created_at) }}</td>
                <td class="px-4 py-3 font-medium">{{ mv.product_name }}</td>
                <td class="px-4 py-3">
                  <Badge variant="outline">{{ MOVEMENT_LABELS[mv.movement_type] || mv.movement_type }}</Badge>
                </td>
                <td
                  class="px-4 py-3 text-right font-semibold tabular-nums"
                  :class="mv.qty_delta >= 0 ? 'text-emerald-600' : 'text-rose-600'"
                >
                  {{ mv.qty_delta > 0 ? `+${mv.qty_delta}` : mv.qty_delta }} {{ mv.unit }}
                </td>
                <td class="px-4 py-3 text-right text-xs text-muted-foreground tabular-nums">
                  {{ mv.stock_before }} &rarr; <strong class="text-foreground">{{ mv.stock_after }}</strong>
                </td>
                <td class="px-4 py-3 text-xs">{{ mv.created_by_name || '-' }}</td>
                <td class="px-4 py-3 text-xs text-muted-foreground">{{ mv.notes || '-' }}</td>
              </tr>
            </tbody>
          </Table>
        </Card>
      </template>

      <template v-else>
        <Card class="max-w-xl p-6">
          <div class="mb-4 flex items-center gap-2">
            <ClipboardCheck class="h-5 w-5 text-primary" />
            <h2 class="text-base font-bold">Pencocokan Stok Fisik (Stock Opname)</h2>
          </div>

          <form class="space-y-4" @submit.prevent="submitOpname">
            <div class="space-y-1.5">
              <Label>Pilih Produk</Label>
              <Select :model-value="opnameProductId" @update:model-value="onOpnameProductChange">
                <option v-for="p in products" :key="p.id" :value="p.id">
                  {{ p.product_name }} (Sistem: {{ p.current_stock }} {{ p.unit }})
                </option>
              </Select>
            </div>

            <div class="grid grid-cols-2 gap-4">
              <div class="rounded-lg border border-border bg-slate-50 p-3">
                <p class="text-xs text-muted-foreground">Stok di Sistem</p>
                <p class="mt-1 text-xl font-bold tabular-nums">
                  {{ selectedOpnameProduct?.current_stock ?? 0 }} {{ selectedOpnameProduct?.unit || '' }}
                </p>
              </div>
              <div class="rounded-lg border border-border bg-slate-50 p-3">
                <p class="text-xs text-muted-foreground">Selisih Hitung</p>
                <p
                  class="mt-1 text-xl font-bold tabular-nums"
                  :class="opnameDelta === 0 ? 'text-slate-600' : opnameDelta > 0 ? 'text-emerald-600' : 'text-rose-600'"
                >
                  {{ opnameDelta > 0 ? `+${opnameDelta}` : opnameDelta }}
                </p>
              </div>
            </div>

            <div class="space-y-1.5">
              <Label>Stok Fisik Aktual di Rak / Gudang</Label>
              <Input type="number" min="0" v-model="opnameActualStock" required />
            </div>

            <div class="space-y-1.5">
              <Label>Keterangan Selisih (Opsional)</Label>
              <Input v-model="opnameNotes" placeholder="Contoh: Barang rusak / hitung ulang akhir minggu" />
            </div>

            <Button type="submit" :disabled="submittingOpname || !opnameProductId">
              {{ submittingOpname ? 'Menyimpan...' : 'Simpan Hasil Stock Opname' }}
            </Button>
          </form>
        </Card>
      </template>
    </template>
  </div>
</template>
