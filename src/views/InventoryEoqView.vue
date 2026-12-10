<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { AlertTriangle, BellOff, Lock, RefreshCw, Settings2, ShoppingBag } from 'lucide-vue-next'
import Alert from '@/components/ui/Alert.vue'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Dialog from '@/components/ui/Dialog.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import Select from '@/components/ui/Select.vue'
import Table from '@/components/ui/Table.vue'
import { api, extractApiError } from '@/lib/api'
import { formatIDR } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import type { EoqRopProductRow, StockAlertItem, SupplierItem } from '@/types/api'

const auth = useAuthStore()
const router = useRouter()

const rows = ref<EoqRopProductRow[]>([])
const alerts = ref<StockAlertItem[]>([])
const suppliers = ref<SupplierItem[]>([])
const loading = ref(true)
const busy = ref(false)
const msg = ref('')
const errMsg = ref('')

// Edit Config Modal
const cfgOpen = ref(false)
const editTarget = ref<EoqRopProductRow | null>(null)
const formSupplierId = ref('')
const formMode = ref<'auto' | 'manual'>('auto')
const formOrderingCost = ref('15000')
const formHoldingRate = ref('0.20')
const formManualDemand = ref('')
const formLeadTime = ref('2')
const formSafetyStock = ref('2')

async function loadData() {
  if (!auth.isPremium) {
    loading.value = false
    return
  }
  loading.value = true
  try {
    const [eoqRes, alertRes, supRes] = await Promise.all([
      api.get<EoqRopProductRow[]>('/inventory/eoq-rop'),
      api.get<StockAlertItem[]>('/inventory/alerts'),
      api.get<SupplierItem[]>('/inventory/suppliers'),
    ])
    rows.value = eoqRes.data
    alerts.value = alertRes.data
    suppliers.value = supRes.data
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal memuat data EOQ & ROP.').message
  } finally {
    loading.value = false
  }
}

onMounted(loadData)

async function recalculateAll() {
  msg.value = ''
  errMsg.value = ''
  busy.value = true
  try {
    const res = await api.post<{ recalculated: number; alerts_active: number }>(
      '/inventory/eoq-rop/recalculate',
    )
    msg.value = `Berhasil menghitung ulang ${res.data.recalculated} produk (${res.data.alerts_active} produk butuh kulakan).`
    await loadData()
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal menghitung ulang.').message
  } finally {
    busy.value = false
  }
}

function openConfig(row: EoqRopProductRow) {
  editTarget.value = row
  formSupplierId.value = row.preferred_supplier_id || ''
  formMode.value = row.calc_mode
  formOrderingCost.value = String(row.ordering_cost)
  formHoldingRate.value = String(row.holding_cost_rate)
  formManualDemand.value = row.manual_annual_demand ? String(row.manual_annual_demand) : ''
  formLeadTime.value = String(row.lead_time_days)
  formSafetyStock.value = String(row.safety_stock)
  cfgOpen.value = true
}

async function saveConfig() {
  if (!editTarget.value) return
  errMsg.value = ''
  busy.value = true
  try {
    await api.put(`/inventory/eoq-rop/${editTarget.value.product_id}`, {
      preferred_supplier_id: formSupplierId.value || null,
      calc_mode: formMode.value,
      ordering_cost: Number(formOrderingCost.value) || 0,
      holding_cost_rate: Number(formHoldingRate.value) || 0.2,
      manual_annual_demand: formManualDemand.value ? Number(formManualDemand.value) : null,
      lead_time_days: Number(formLeadTime.value) || 0,
      safety_stock: Number(formSafetyStock.value) || 0,
    })
    cfgOpen.value = false
    msg.value = `Parameter EOQ & ROP '${editTarget.value.product_name}' diperbarui.`
    await loadData()
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal menyimpan konfigurasi.').message
  } finally {
    busy.value = false
  }
}

async function createDraftPo(alert: StockAlertItem) {
  msg.value = ''
  errMsg.value = ''
  busy.value = true
  try {
    await api.post(`/inventory/alerts/${alert.id}/create-po`, {
      supplier_id: alert.preferred_supplier_id || null,
      ordered_qty: alert.recommended_eoq || 10,
      submit_immediately: false,
    })
    msg.value = `Draft PO untuk '${alert.product_name}' (${alert.recommended_eoq} ${alert.unit}) berhasil dibuat!`
    await loadData()
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal membuat Draft PO.').message
  } finally {
    busy.value = false
  }
}

async function dismissAlert(alert: StockAlertItem) {
  await api.post(`/inventory/alerts/${alert.id}/dismiss`)
  await loadData()
}
</script>

<template>
  <div class="space-y-6">
    <!-- Non-Premium Lock Gate -->
    <Card v-if="!auth.isPremium" class="p-8 text-center space-y-4">
      <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
        <Lock class="h-6 w-6" />
      </div>
      <div class="mx-auto max-w-md space-y-1.5">
        <h2 class="text-lg font-bold">Smart Stock Management (EOQ &amp; ROP) Khusus Paket Premium</h2>
        <p class="text-sm text-muted-foreground">
          Upgrade ke Paket Premium untuk menghitung batas kulakan aman (ROP), jumlah pesan optimal
          (EOQ), dan membuat Purchase Order otomatis dalam 1 klik.
        </p>
      </div>
      <Button @click="router.push('/subscription')">Lihat Paket Premium</Button>
    </Card>

    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p class="text-sm text-muted-foreground">
            Perhitungan otomatis berdasarkan histori penjualan POS 30 hari terakhir (atau mode manual).
          </p>
        </div>
        <Button :disabled="busy" @click="recalculateAll">
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': busy }" />
          Hitung Ulang Semua EOQ &amp; ROP
        </Button>
      </div>

      <Alert v-if="msg" variant="success">{{ msg }}</Alert>
      <Alert v-if="errMsg" variant="destructive">{{ errMsg }}</Alert>

      <!-- Active Reorder Alerts -->
      <Card v-if="alerts.length > 0" class="overflow-hidden border-amber-200">
        <div class="flex items-center justify-between border-b border-amber-200 bg-amber-50 px-5 py-3">
          <div class="flex items-center gap-2 text-amber-900">
            <AlertTriangle class="h-4 w-4 text-amber-600" />
            <h2 class="text-sm font-bold">Peringatan Perlu Kulakan ({{ alerts.length }} Barang)</h2>
          </div>
          <Button size="sm" variant="outline" @click="router.push('/inventory/procurement')">
            Buka Daftar PO
          </Button>
        </div>

        <div class="divide-y divide-border">
          <div
            v-for="a in alerts"
            :key="a.id"
            class="flex flex-col gap-3 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div>
              <div class="flex items-center gap-2">
                <p class="font-semibold">{{ a.product_name }}</p>
                <Badge :variant="a.alert_type === 'out_of_stock' ? 'destructive' : 'warning'">
                  {{ a.alert_type === 'out_of_stock' ? 'Stok Habis' : 'Di Bawah ROP' }}
                </Badge>
                <Badge v-if="a.status === 'ordered'" variant="success">Sudah Ada PO</Badge>
              </div>
              <p class="mt-1 text-xs text-muted-foreground tabular-nums">
                Stok saat ini: <strong class="text-foreground">{{ a.current_stock }} {{ a.unit }}</strong> ·
                Batas ROP: <strong>{{ a.rop_at_trigger }}</strong> ·
                Saran Beli EOQ: <strong class="text-primary">{{ a.recommended_eoq }} {{ a.unit }}</strong>
                <span v-if="a.preferred_supplier_name"> · Supplier: {{ a.preferred_supplier_name }}</span>
              </p>
            </div>

            <div class="flex items-center gap-2">
              <Button
                v-if="a.status === 'open'"
                size="sm"
                :disabled="busy"
                @click="createDraftPo(a)"
              >
                <ShoppingBag class="h-3.5 w-3.5" />
                Buat Draft PO ({{ a.recommended_eoq }})
              </Button>
              <Button size="sm" variant="ghost" @click="dismissAlert(a)">
                <BellOff class="h-3.5 w-3.5" />
                Abaikan
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <!-- EOQ / ROP Product Table -->
      <Card class="overflow-hidden">
        <div v-if="loading" class="py-10 text-center text-sm text-muted-foreground">
          Memuat konfigurasi EOQ &amp; ROP...
        </div>
        <Table v-else>
          <thead>
            <tr class="border-b border-border bg-slate-50 text-left text-xs font-semibold text-muted-foreground">
              <th class="px-4 py-3">Produk</th>
              <th class="px-4 py-3">Supplier Utama</th>
              <th class="px-4 py-3">Mode</th>
              <th class="px-4 py-3 text-right">Jual/Hari</th>
              <th class="px-4 py-3 text-right">Stok</th>
              <th class="px-4 py-3 text-right">Batas ROP</th>
              <th class="px-4 py-3 text-right">Saran EOQ</th>
              <th class="px-4 py-3 text-right">Atur</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="r in rows" :key="r.product_id" class="hover:bg-slate-50/70">
              <td class="px-4 py-3">
                <p class="font-medium">{{ r.product_name }}</p>
                <p class="text-xs text-muted-foreground tabular-nums">
                  HPP {{ formatIDR(r.cost_price) }} · Ongkir {{ formatIDR(r.ordering_cost) }}
                </p>
              </td>
              <td class="px-4 py-3 text-xs">{{ r.preferred_supplier_name || 'Belum dipilih' }}</td>
              <td class="px-4 py-3">
                <Badge variant="outline">{{ r.calc_mode === 'auto' ? 'Otomatis' : 'Manual' }}</Badge>
              </td>
              <td class="px-4 py-3 text-right text-sm tabular-nums">{{ r.avg_daily_demand }}/hr</td>
              <td class="px-4 py-3 text-right">
                <Badge :variant="r.needs_reorder ? 'warning' : 'success'" class="tabular-nums">
                  {{ r.current_stock }} {{ r.unit }}
                </Badge>
              </td>
              <td class="px-4 py-3 text-right font-semibold tabular-nums">{{ r.rop_level }}</td>
              <td class="px-4 py-3 text-right font-bold text-primary tabular-nums">{{ r.eoq_qty }}</td>
              <td class="px-4 py-3 text-right">
                <Button size="sm" variant="outline" @click="openConfig(r)">
                  <Settings2 class="h-3.5 w-3.5" />
                  Parameter
                </Button>
              </td>
            </tr>
          </tbody>
        </Table>
      </Card>
    </template>

    <!-- Edit EOQ/ROP Parameter Modal -->
    <Dialog
      :open="cfgOpen"
      @update:open="(v) => (cfgOpen = v)"
      title="Parameter EOQ & ROP"
      :description="editTarget ? `Produk: ${editTarget.product_name}` : ''"
    >
      <form class="space-y-3" @submit.prevent="saveConfig">
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <Label>Mode Hitung</Label>
            <Select v-model="formMode">
              <option value="auto">Otomatis (Histori POS)</option>
              <option value="manual">Manual (Override)</option>
            </Select>
          </div>
          <div class="space-y-1.5">
            <Label>Supplier Utama</Label>
            <Select v-model="formSupplierId">
              <option value="">Pilih Supplier...</option>
              <option v-for="s in suppliers" :key="s.id" :value="s.id">
                {{ s.supplier_name }}
              </option>
            </Select>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <Label>Ongkir / Biaya Pesan (Rp)</Label>
            <Input type="number" min="0" v-model="formOrderingCost" required />
          </div>
          <div class="space-y-1.5">
            <Label>Rasio Biaya Simpan / Thn</Label>
            <Input type="number" step="0.01" min="0" v-model="formHoldingRate" required />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <Label>Lama Kirim Supplier (Hari)</Label>
            <Input type="number" min="0" v-model="formLeadTime" required />
          </div>
          <div class="space-y-1.5">
            <Label>Stok Pengaman (Safety Stock)</Label>
            <Input type="number" min="0" v-model="formSafetyStock" required />
          </div>
        </div>

        <div class="space-y-1.5">
          <Label>
            Estimasi Permintaan Tahunan (Opsional / untuk produk baru atau mode manual)
          </Label>
          <Input type="number" min="0" v-model="formManualDemand" placeholder="Misal: 1200 unit/tahun" />
        </div>

        <Button type="submit" class="w-full" :disabled="busy">
          Simpan &amp; Hitung Ulang
        </Button>
      </form>
    </Dialog>
  </div>
</template>
