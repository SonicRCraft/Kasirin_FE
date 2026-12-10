<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { CheckCircle, Lock, Plus, Send, Trash2, XCircle } from 'lucide-vue-next'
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
import { formatDateTimeID, formatIDR } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import type { ProductItem, PurchaseOrderRecord, SupplierItem } from '@/types/api'

const auth = useAuthStore()
const router = useRouter()

const activeTab = ref<'po' | 'suppliers'>('po')
const pos = ref<PurchaseOrderRecord[]>([])
const suppliers = ref<SupplierItem[]>([])
const products = ref<ProductItem[]>([])
const loading = ref(true)
const busy = ref(false)
const msg = ref('')
const errMsg = ref('')

// Supplier Modal
const supOpen = ref(false)
const supName = ref('')
const supContact = ref('')
const supPhone = ref('')
const supAddress = ref('')
const supLead = ref('2')

// Create PO Modal
const poOpen = ref(false)
const poSupplierId = ref('')
const poProductId = ref('')
const poQty = ref('20')
const poUnitCost = ref('')
const poNotes = ref('')

const STATUS_BADGE: Record<string, { label: string; variant: 'secondary' | 'warning' | 'success' | 'destructive' | 'default' }> = {
  draft: { label: 'Draft', variant: 'secondary' },
  ordered: { label: 'Dipesan', variant: 'default' },
  partial_received: { label: 'Diterima Sebagian', variant: 'warning' },
  received: { label: 'Diterima Penuh', variant: 'success' },
  cancelled: { label: 'Dibatalkan', variant: 'destructive' },
}

async function loadData() {
  if (!auth.isPremium) {
    loading.value = false
    return
  }
  loading.value = true
  try {
    const [poRes, supRes, prodRes] = await Promise.all([
      api.get<PurchaseOrderRecord[]>('/inventory/purchase-orders'),
      api.get<SupplierItem[]>('/inventory/suppliers'),
      api.get<ProductItem[]>('/products'),
    ])
    pos.value = poRes.data
    suppliers.value = supRes.data
    products.value = prodRes.data
  } finally {
    loading.value = false
  }
}

onMounted(loadData)

function openCreateSupplier() {
  supName.value = ''
  supContact.value = ''
  supPhone.value = ''
  supAddress.value = ''
  supLead.value = '2'
  supOpen.value = true
}

async function saveSupplier() {
  errMsg.value = ''
  busy.value = true
  try {
    await api.post('/inventory/suppliers', {
      supplier_name: supName.value,
      contact_person: supContact.value || null,
      phone: supPhone.value || null,
      address: supAddress.value || null,
      default_lead_time_days: Number(supLead.value) || 2,
    })
    supOpen.value = false
    msg.value = 'Supplier berhasil ditambahkan.'
    await loadData()
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal menyimpan supplier.').message
  } finally {
    busy.value = false
  }
}

async function deleteSupplier(s: SupplierItem) {
  if (!confirm(`Hapus supplier '${s.supplier_name}'?`)) return
  await api.delete(`/inventory/suppliers/${s.id}`)
  await loadData()
}

function openCreatePo() {
  poSupplierId.value = suppliers.value[0]?.id || ''
  poProductId.value = products.value[0]?.id || ''
  const firstProd = products.value[0]
  poUnitCost.value = firstProd ? String(firstProd.cost_price) : '0'
  poQty.value = '20'
  poNotes.value = ''
  poOpen.value = true
}

function onPoProductChange(pid: string) {
  poProductId.value = pid
  const found = products.value.find((p) => p.id === pid)
  if (found) {
    poUnitCost.value = String(found.cost_price)
  }
}

async function savePo() {
  errMsg.value = ''
  busy.value = true
  try {
    await api.post('/inventory/purchase-orders', {
      supplier_id: poSupplierId.value,
      notes: poNotes.value || null,
      submit_immediately: false,
      items: [
        {
          product_id: poProductId.value,
          ordered_qty: Math.max(1, Number(poQty.value) || 1),
          unit_cost: Number(poUnitCost.value) || 0,
        },
      ],
    })
    poOpen.value = false
    msg.value = 'Draft Purchase Order berhasil dibuat.'
    await loadData()
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal membuat PO.').message
  } finally {
    busy.value = false
  }
}

async function orderPo(po: PurchaseOrderRecord) {
  busy.value = true
  try {
    await api.post(`/inventory/purchase-orders/${po.id}/order`)
    msg.value = `PO ${po.po_number} ditandai sudah dikirim ke supplier.`
    await loadData()
  } finally {
    busy.value = false
  }
}

async function receivePo(po: PurchaseOrderRecord) {
  if (!confirm(`Konfirmasi terima semua barang untuk ${po.po_number}? Stok produk akan bertambah otomatis.`)) {
    return
  }
  busy.value = true
  try {
    await api.post(`/inventory/purchase-orders/${po.id}/receive`, { items: [] })
    msg.value = `Barang untuk PO ${po.po_number} berhasil diterima dan stok bertambah!`
    await loadData()
  } catch (err) {
    errMsg.value = extractApiError(err, 'Gagal menerima PO.').message
  } finally {
    busy.value = false
  }
}

async function cancelPo(po: PurchaseOrderRecord) {
  if (!confirm(`Batalkan PO ${po.po_number}?`)) return
  await api.post(`/inventory/purchase-orders/${po.id}/cancel`)
  await loadData()
}
</script>

<template>
  <div class="space-y-5">
    <Card v-if="!auth.isPremium" class="p-8 text-center space-y-4">
      <div class="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
        <Lock class="h-6 w-6" />
      </div>
      <div class="mx-auto max-w-md space-y-1.5">
        <h2 class="text-lg font-bold">Supplier &amp; Purchase Order Khusus Paket Premium</h2>
        <p class="text-sm text-muted-foreground">
          Catat data agen kulakan, kirim Purchase Order (PO), dan terima barang masuk otomatis ke stok.
        </p>
      </div>
      <Button @click="router.push('/subscription')">Lihat Paket Premium</Button>
    </Card>

    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex gap-2">
          <Button :variant="activeTab === 'po' ? 'default' : 'outline'" @click="activeTab = 'po'">
            Purchase Order ({{ pos.length }})
          </Button>
          <Button :variant="activeTab === 'suppliers' ? 'default' : 'outline'" @click="activeTab = 'suppliers'">
            Master Supplier ({{ suppliers.length }})
          </Button>
        </div>

        <Button v-if="activeTab === 'po'" @click="openCreatePo" :disabled="suppliers.length === 0 || products.length === 0">
          <Plus class="h-4 w-4" />
          Buat PO Baru
        </Button>
        <Button v-else @click="openCreateSupplier">
          <Plus class="h-4 w-4" />
          Tambah Supplier
        </Button>
      </div>

      <Alert v-if="msg" variant="success">{{ msg }}</Alert>
      <Alert v-if="errMsg" variant="destructive">{{ errMsg }}</Alert>

      <template v-if="activeTab === 'po'">
        <Card class="overflow-hidden">
          <div v-if="loading" class="py-10 text-center text-sm text-muted-foreground">Memuat PO...</div>
          <div v-else-if="pos.length === 0" class="py-10 text-center text-sm text-muted-foreground">
            Belum ada Purchase Order. Buat PO manual atau melalui peringatan ROP.
          </div>
          <Table v-else>
            <thead>
              <tr class="border-b border-border bg-slate-50 text-left text-xs font-semibold text-muted-foreground">
                <th class="px-4 py-3">No. PO</th>
                <th class="px-4 py-3">Supplier</th>
                <th class="px-4 py-3">Barang</th>
                <th class="px-4 py-3 text-right">Total Biaya</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border">
              <tr v-for="po in pos" :key="po.id" class="hover:bg-slate-50/70">
                <td class="px-4 py-3">
                  <p class="font-mono text-xs font-semibold">{{ po.po_number }}</p>
                  <p class="text-[11px] text-muted-foreground">{{ formatDateTimeID(po.created_at) }}</p>
                </td>
                <td class="px-4 py-3 text-sm font-medium">{{ po.supplier_name }}</td>
                <td class="px-4 py-3 text-xs">
                  <div v-for="it in po.items" :key="it.id">
                    {{ it.product_name }} ({{ it.received_qty }}/{{ it.ordered_qty }} {{ it.unit }})
                  </div>
                </td>
                <td class="px-4 py-3 text-right font-semibold tabular-nums">
                  {{ formatIDR(po.total_cost) }}
                </td>
                <td class="px-4 py-3">
                  <Badge :variant="STATUS_BADGE[po.status]?.variant || 'secondary'">
                    {{ STATUS_BADGE[po.status]?.label || po.status }}
                  </Badge>
                </td>
                <td class="px-4 py-3 text-right">
                  <div class="inline-flex items-center gap-1.5">
                    <Button v-if="po.status === 'draft'" size="sm" variant="outline" :disabled="busy" @click="orderPo(po)">
                      <Send class="h-3.5 w-3.5" />
                      Kirim
                    </Button>
                    <Button
                      v-if="po.status === 'draft' || po.status === 'ordered' || po.status === 'partial_received'"
                      size="sm"
                      :disabled="busy"
                      @click="receivePo(po)"
                    >
                      <CheckCircle class="h-3.5 w-3.5" />
                      Terima Barang
                    </Button>
                    <Button
                      v-if="po.status === 'draft' || po.status === 'ordered'"
                      size="sm"
                      variant="ghost"
                      class="text-destructive"
                      @click="cancelPo(po)"
                    >
                      <XCircle class="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </td>
              </tr>
            </tbody>
          </Table>
        </Card>
      </template>

      <template v-else>
        <Card class="overflow-hidden">
          <div v-if="suppliers.length === 0" class="py-10 text-center text-sm text-muted-foreground">
            Belum ada data supplier / agen kulakan.
          </div>
          <Table v-else>
            <thead>
              <tr class="border-b border-border bg-slate-50 text-left text-xs font-semibold text-muted-foreground">
                <th class="px-4 py-3">Nama Supplier</th>
                <th class="px-4 py-3">Kontak PIC</th>
                <th class="px-4 py-3">No. HP / WA</th>
                <th class="px-4 py-3 text-right">Lead Time</th>
                <th class="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border">
              <tr v-for="s in suppliers" :key="s.id" class="hover:bg-slate-50/70">
                <td class="px-4 py-3 font-medium">
                  <p>{{ s.supplier_name }}</p>
                  <p class="text-xs text-muted-foreground">{{ s.address || '-' }}</p>
                </td>
                <td class="px-4 py-3 text-sm">{{ s.contact_person || '-' }}</td>
                <td class="px-4 py-3 text-sm">{{ s.phone || '-' }}</td>
                <td class="px-4 py-3 text-right tabular-nums">{{ s.default_lead_time_days }} hari</td>
                <td class="px-4 py-3 text-right">
                  <Button size="sm" variant="ghost" class="text-destructive" @click="deleteSupplier(s)">
                    <Trash2 class="h-3.5 w-3.5" />
                  </Button>
                </td>
              </tr>
            </tbody>
          </Table>
        </Card>
      </template>
    </template>

    <!-- Supplier Modal -->
    <Dialog :open="supOpen" @update:open="(v) => (supOpen = v)" title="Tambah Supplier Baru">
      <form class="space-y-3" @submit.prevent="saveSupplier">
        <div class="space-y-1.5">
          <Label>Nama Supplier / Agen</Label>
          <Input v-model="supName" placeholder="Agen Sembako Jaya" required />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <Label>Nama Kontak / Sales</Label>
            <Input v-model="supContact" placeholder="Pak Hendra" />
          </div>
          <div class="space-y-1.5">
            <Label>No. Telepon / WA</Label>
            <Input v-model="supPhone" placeholder="0812..." />
          </div>
        </div>
        <div class="space-y-1.5">
          <Label>Lama Pengiriman Standar (Hari)</Label>
          <Input type="number" min="0" v-model="supLead" required />
        </div>
        <div class="space-y-1.5">
          <Label>Alamat</Label>
          <Input v-model="supAddress" placeholder="Pasar Induk..." />
        </div>
        <Button type="submit" class="w-full" :disabled="busy">Simpan Supplier</Button>
      </form>
    </Dialog>

    <!-- PO Modal -->
    <Dialog :open="poOpen" @update:open="(v) => (poOpen = v)" title="Buat Purchase Order (PO)">
      <form class="space-y-3" @submit.prevent="savePo">
        <div class="space-y-1.5">
          <Label>Supplier Tujuan</Label>
          <Select v-model="poSupplierId">
            <option v-for="s in suppliers" :key="s.id" :value="s.id">{{ s.supplier_name }}</option>
          </Select>
        </div>
        <div class="space-y-1.5">
          <Label>Produk yang Dipesan</Label>
          <Select :model-value="poProductId" @update:model-value="onPoProductChange">
            <option v-for="p in products" :key="p.id" :value="p.id">{{ p.product_name }}</option>
          </Select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <Label>Jumlah Pesan</Label>
            <Input type="number" min="1" v-model="poQty" required />
          </div>
          <div class="space-y-1.5">
            <Label>Harga Beli Satuan (Rp)</Label>
            <Input type="number" min="0" v-model="poUnitCost" required />
          </div>
        </div>
        <div class="space-y-1.5">
          <Label>Catatan PO</Label>
          <Input v-model="poNotes" placeholder="Kirim pagi hari" />
        </div>
        <Button type="submit" class="w-full" :disabled="busy">Simpan Draft PO</Button>
      </form>
    </Dialog>
  </div>
</template>
