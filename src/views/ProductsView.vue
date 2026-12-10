<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Boxes, Edit3, ImagePlus, Plus, Search, Trash2 } from 'lucide-vue-next'
import Alert from '@/components/ui/Alert.vue'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Dialog from '@/components/ui/Dialog.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import Select from '@/components/ui/Select.vue'
import Table from '@/components/ui/Table.vue'
import { api, extractApiError, resolveBackendUrl } from '@/lib/api'
import { formatIDR, getMonogramClasses, getProductMonogram } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import type { CategoryItem, ProductItem } from '@/types/api'

const auth = useAuthStore()
const activeTab = ref<'products' | 'categories'>('products')
const products = ref<ProductItem[]>([])
const categories = ref<CategoryItem[]>([])
const search = ref('')
const loading = ref(true)
const errorMsg = ref('')

const prodModalOpen = ref(false)
const editingProduct = ref<ProductItem | null>(null)
const formCategoryId = ref('')
const formSku = ref('')
const formBarcode = ref('')
const formName = ref('')
const formSize = ref('')
const formUnit = ref('pcs')
const formCostPrice = ref('0')
const formSellingPrice = ref('0')
const formStock = ref('0')
const formImageFile = ref<File | null>(null)
const savingProd = ref(false)

const newCategoryName = ref('')

const stockModalOpen = ref(false)
const stockTarget = ref<ProductItem | null>(null)
const stockDelta = ref('10')

const canManage = computed(() => auth.hasPermission('product.manage'))

const filteredProducts = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return products.value
  return products.value.filter(
    (p) =>
      p.product_name.toLowerCase().includes(q) ||
      (p.sku && p.sku.toLowerCase().includes(q)) ||
      (p.barcode && p.barcode.toLowerCase().includes(q)),
  )
})

async function loadData() {
  loading.value = true
  try {
    const [pRes, cRes] = await Promise.all([
      api.get<ProductItem[]>('/products'),
      api.get<CategoryItem[]>('/categories'),
    ])
    products.value = pRes.data
    categories.value = cRes.data
  } finally {
    loading.value = false
  }
}

onMounted(loadData)

function openCreateProduct() {
  editingProduct.value = null
  formCategoryId.value = categories.value[0]?.id || ''
  formSku.value = ''
  formBarcode.value = ''
  formName.value = ''
  formSize.value = ''
  formUnit.value = 'pcs'
  formCostPrice.value = '0'
  formSellingPrice.value = '0'
  formStock.value = '0'
  formImageFile.value = null
  errorMsg.value = ''
  prodModalOpen.value = true
}

function openEditProduct(p: ProductItem) {
  editingProduct.value = p
  formCategoryId.value = p.category_id || ''
  formSku.value = p.sku || ''
  formBarcode.value = p.barcode || ''
  formName.value = p.product_name
  formSize.value = p.product_size || ''
  formUnit.value = p.unit
  formCostPrice.value = String(p.cost_price)
  formSellingPrice.value = String(p.selling_price)
  formStock.value = String(p.current_stock)
  formImageFile.value = null
  errorMsg.value = ''
  prodModalOpen.value = true
}

function onFileSelected(e: Event) {
  const files = (e.target as HTMLInputElement).files
  formImageFile.value = files && files[0] ? files[0] : null
}

async function saveProduct() {
  errorMsg.value = ''
  savingProd.value = true
  try {
    const payload = {
      category_id: formCategoryId.value || null,
      sku: formSku.value || null,
      barcode: formBarcode.value || null,
      product_name: formName.value,
      product_size: formSize.value || null,
      unit: formUnit.value || 'pcs',
      cost_price: Number(formCostPrice.value) || 0,
      selling_price: Number(formSellingPrice.value) || 0,
      current_stock: Number(formStock.value) || 0,
      is_active: true,
    }
    let saved: ProductItem
    if (editingProduct.value) {
      const res = await api.put<ProductItem>(`/products/${editingProduct.value.id}`, payload)
      saved = res.data
    } else {
      const res = await api.post<ProductItem>('/products', payload)
      saved = res.data
    }

    if (formImageFile.value) {
      const fd = new FormData()
      fd.append('file', formImageFile.value)
      await api.post(`/products/${saved.id}/image`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
    }

    prodModalOpen.value = false
    await loadData()
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal menyimpan produk.').message
  } finally {
    savingProd.value = false
  }
}

async function deleteProduct(p: ProductItem) {
  if (!confirm(`Hapus produk "${p.product_name}"?`)) return
  await api.delete(`/products/${p.id}`)
  await loadData()
}

function openStockModal(p: ProductItem) {
  stockTarget.value = p
  stockDelta.value = '10'
  stockModalOpen.value = true
}

async function submitStockAdjust() {
  if (!stockTarget.value) return
  errorMsg.value = ''
  try {
    await api.patch(`/products/${stockTarget.value.id}/stock`, {
      delta: Number(stockDelta.value) || 0,
      notes: 'Penyesuaian stok manual',
    })
    stockModalOpen.value = false
    await loadData()
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal memperbarui stok.').message
  }
}

async function addCategory() {
  if (!newCategoryName.value.trim()) return
  await api.post('/categories', { category_name: newCategoryName.value.trim() })
  newCategoryName.value = ''
  await loadData()
}

async function removeCategory(id: string) {
  if (!confirm('Hapus kategori ini?')) return
  await api.delete(`/categories/${id}`)
  await loadData()
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex gap-2">
        <Button :variant="activeTab === 'products' ? 'default' : 'outline'" @click="activeTab = 'products'">
          Daftar Produk ({{ products.length }})
        </Button>
        <Button :variant="activeTab === 'categories' ? 'default' : 'outline'" @click="activeTab = 'categories'">
          Kategori ({{ categories.length }})
        </Button>
      </div>
      <Button v-if="canManage && activeTab === 'products'" @click="openCreateProduct">
        <Plus class="h-4 w-4" />
        Tambah Produk
      </Button>
    </div>

    <Alert v-if="errorMsg" variant="destructive">{{ errorMsg }}</Alert>

    <template v-if="activeTab === 'products'">
      <div class="relative max-w-sm">
        <Search class="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input v-model="search" class="pl-9" placeholder="Cari produk, SKU, atau barcode..." />
      </div>

      <Card class="overflow-hidden">
        <div v-if="loading" class="py-10 text-center text-sm text-muted-foreground">Memuat katalog...</div>
        <div v-else-if="filteredProducts.length === 0" class="py-10 text-center text-sm text-muted-foreground">
          Belum ada produk.
        </div>
        <Table v-else>
          <thead>
            <tr class="border-b border-border bg-slate-50 text-left text-xs font-semibold text-muted-foreground">
              <th class="px-4 py-3">Produk</th>
              <th class="px-4 py-3">Kategori</th>
              <th class="px-4 py-3">Barcode / SKU</th>
              <th class="px-4 py-3 text-right">Harga Beli</th>
              <th class="px-4 py-3 text-right">Harga Jual</th>
              <th class="px-4 py-3 text-right">Stok</th>
              <th v-if="canManage" class="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="p in filteredProducts" :key="p.id" class="hover:bg-slate-50/70">
              <td class="px-4 py-3">
                <div class="flex items-center gap-3">
                  <div
                    v-if="p.img_url"
                    class="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-border bg-muted"
                  >
                    <img :src="resolveBackendUrl(p.img_url)" class="h-full w-full object-cover" />
                  </div>
                  <div
                    v-else
                    :class="[
                      'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-xs font-bold',
                      getMonogramClasses(p.product_name),
                    ]"
                  >
                    {{ getProductMonogram(p.product_name) }}
                  </div>
                  <div>
                    <p class="font-medium">{{ p.product_name }}</p>
                    <p class="text-xs text-muted-foreground">{{ p.product_size || '-' }} ({{ p.unit }})</p>
                  </div>
                </div>
              </td>
              <td class="px-4 py-3 text-xs">{{ p.category_name || '-' }}</td>
              <td class="px-4 py-3 font-mono text-xs text-muted-foreground">{{ p.barcode || p.sku || '-' }}</td>
              <td class="px-4 py-3 text-right text-xs tabular-nums">{{ formatIDR(p.cost_price) }}</td>
              <td class="px-4 py-3 text-right font-semibold tabular-nums">{{ formatIDR(p.selling_price) }}</td>
              <td class="px-4 py-3 text-right">
                <Badge :variant="p.current_stock <= 5 ? 'warning' : 'secondary'" class="tabular-nums">
                  {{ p.current_stock }} {{ p.unit }}
                </Badge>
              </td>
              <td v-if="canManage" class="px-4 py-3 text-right">
                <div class="inline-flex items-center gap-1">
                  <Button size="sm" variant="outline" title="Tambah/Kurang Stok" @click="openStockModal(p)">
                    <Boxes class="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="outline" @click="openEditProduct(p)">
                    <Edit3 class="h-3.5 w-3.5" />
                  </Button>
                  <Button size="sm" variant="ghost" class="text-destructive" @click="deleteProduct(p)">
                    <Trash2 class="h-3.5 w-3.5" />
                  </Button>
                </div>
              </td>
            </tr>
          </tbody>
        </Table>
      </Card>
    </template>

    <template v-else>
      <Card class="p-5 space-y-4">
        <form v-if="canManage" class="flex max-w-md gap-2" @submit.prevent="addCategory">
          <Input v-model="newCategoryName" placeholder="Nama kategori baru (misal: Minyak Goreng)" required />
          <Button type="submit">Tambah</Button>
        </form>

        <div class="divide-y divide-border">
          <div v-for="cat in categories" :key="cat.id" class="flex items-center justify-between py-3">
            <span class="font-medium">{{ cat.category_name }}</span>
            <Button v-if="canManage" size="sm" variant="ghost" class="text-destructive" @click="removeCategory(cat.id)">
              <Trash2 class="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card>
    </template>

    <Dialog
      :open="prodModalOpen"
      @update:open="(v) => (prodModalOpen = v)"
      :title="editingProduct ? 'Edit Produk' : 'Tambah Produk Baru'"
      description="Foto produk disimpan aman ke MinIO S3."
    >
      <form class="space-y-3" @submit.prevent="saveProduct">
        <div class="space-y-1.5">
          <Label>Nama Produk</Label>
          <Input v-model="formName" placeholder="Beras Ramos 5kg" required />
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <Label>Kategori</Label>
            <Select v-model="formCategoryId">
              <option value="">Tanpa Kategori</option>
              <option v-for="c in categories" :key="c.id" :value="c.id">{{ c.category_name }}</option>
            </Select>
          </div>
          <div class="space-y-1.5">
            <Label>Satuan</Label>
            <Input v-model="formUnit" placeholder="pcs / kg / dus" required />
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div class="space-y-1.5">
            <Label>Ukuran/Varian</Label>
            <Input v-model="formSize" placeholder="5kg" />
          </div>
          <div class="space-y-1.5">
            <Label>SKU</Label>
            <Input v-model="formSku" placeholder="BRS-001" />
          </div>
          <div class="space-y-1.5">
            <Label>Barcode</Label>
            <Input v-model="formBarcode" placeholder="899123456" />
          </div>
        </div>

        <div class="grid grid-cols-3 gap-3">
          <div class="space-y-1.5">
            <Label>Harga Beli (HPP)</Label>
            <Input type="number" min="0" class="tabular-nums" v-model="formCostPrice" required />
          </div>
          <div class="space-y-1.5">
            <Label>Harga Jual</Label>
            <Input type="number" min="0" class="tabular-nums" v-model="formSellingPrice" required />
          </div>
          <div class="space-y-1.5">
            <Label>Stok Saat Ini</Label>
            <Input type="number" min="0" class="tabular-nums" v-model="formStock" required />
          </div>
        </div>

        <div class="space-y-1.5">
          <Label class="flex items-center gap-1.5">
            <ImagePlus class="h-4 w-4" /> Foto Produk (Upload ke MinIO)
          </Label>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            class="block w-full text-xs text-muted-foreground file:mr-3 file:rounded-md file:border file:border-border file:bg-muted file:px-3 file:py-1.5 file:text-xs file:font-medium"
            @change="onFileSelected"
          />
        </div>

        <Alert v-if="errorMsg" variant="destructive">{{ errorMsg }}</Alert>

        <Button type="submit" class="w-full" :disabled="savingProd">
          {{ savingProd ? 'Menyimpan...' : 'Simpan Produk' }}
        </Button>
      </form>
    </Dialog>

    <Dialog
      :open="stockModalOpen"
      @update:open="(v) => (stockModalOpen = v)"
      title="Sesuaikan Stok Cepat"
      :description="stockTarget ? `Produk: ${stockTarget.product_name} (Stok saat ini: ${stockTarget.current_stock})` : ''"
    >
      <form class="space-y-4" @submit.prevent="submitStockAdjust">
        <div class="space-y-1.5">
          <Label>Tambah / Kurang Stok (gunakan angka negatif untuk mengurangi)</Label>
          <Input type="number" class="tabular-nums" v-model="stockDelta" required />
        </div>
        <Button type="submit" class="w-full">Perbarui Stok</Button>
      </form>
    </Dialog>
  </div>
</template>
