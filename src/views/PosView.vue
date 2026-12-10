<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import axios from 'axios'
import { Minus, Plus, Search, ShoppingCart, Trash2, WifiOff } from 'lucide-vue-next'
import Alert from '@/components/ui/Alert.vue'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Dialog from '@/components/ui/Dialog.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import ReceiptModal from '@/components/ReceiptModal.vue'
import { api, extractApiError, resolveBackendUrl } from '@/lib/api'
import {
  decrementCachedProductStock,
  loadCatalogCache,
  saveCatalogCache,
} from '@/lib/offlineDb'
import { formatIDR, getMonogramClasses, getProductMonogram } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import { useCartStore } from '@/stores/cart'
import { useOfflineStore } from '@/stores/offline'
import type { CategoryItem, ProductItem, TransactionRecord } from '@/types/api'

const auth = useAuthStore()
const cart = useCartStore()
const offline = useOfflineStore()

const products = ref<ProductItem[]>([])
const categories = ref<CategoryItem[]>([])
const search = ref('')
const searchInputWrap = ref<HTMLElement | null>(null)
const selectedCategory = ref<string>('all')
const loading = ref(true)
const usingCachedCatalog = ref(false)
const feedbackError = ref('')
const offlineNotice = ref('')

const checkoutOpen = ref(false)
const paymentMethod = ref<'cash' | 'qris' | 'transfer'>('cash')
const amountPaidInput = ref('0')
const notesInput = ref('')
const submitting = ref(false)

const receiptOpen = ref(false)
const lastTransaction = ref<TransactionRecord | null>(null)

const filteredProducts = computed(() => {
  const q = search.value.trim().toLowerCase()
  return products.value.filter((p) => {
    const matchCat = selectedCategory.value === 'all' || p.category_id === selectedCategory.value
    const matchQ =
      !q ||
      p.product_name.toLowerCase().includes(q) ||
      (p.barcode && p.barcode.toLowerCase().includes(q)) ||
      (p.sku && p.sku.toLowerCase().includes(q))
    return matchCat && matchQ
  })
})

const amountPaidNum = computed(() => Math.max(0, Number(amountPaidInput.value) || 0))
const changeAmount = computed(() => Math.max(0, amountPaidNum.value - cart.grandTotal))

async function loadCatalog() {
  const tenantId = auth.me?.tenant.id
  loading.value = true
  usingCachedCatalog.value = false

  if (!offline.isOnline && tenantId) {
    const cached = await loadCatalogCache(tenantId)
    products.value = cached.products
    categories.value = cached.categories
    usingCachedCatalog.value = true
    loading.value = false
    return
  }

  try {
    const [prodRes, catRes] = await Promise.all([
      api.get<ProductItem[]>('/products', { params: { active_only: true } }),
      api.get<CategoryItem[]>('/categories'),
    ])
    products.value = prodRes.data
    categories.value = catRes.data
    if (tenantId) {
      void saveCatalogCache(tenantId, prodRes.data, catRes.data)
    }
  } catch (err) {
    if (tenantId && axios.isAxiosError(err) && !err.response) {
      const cached = await loadCatalogCache(tenantId)
      products.value = cached.products
      categories.value = cached.categories
      usingCachedCatalog.value = true
    } else {
      feedbackError.value = extractApiError(err, 'Gagal memuat katalog produk.').message
    }
  } finally {
    loading.value = false
  }
}

watch(
  () => [offline.isOnline, offline.pendingCount],
  ([online, count], [prevOnline, prevCount]) => {
    if (online && (!prevOnline || (prevCount && count === 0))) {
      void loadCatalog()
    }
  },
)

function onGlobalKeydown(e: KeyboardEvent) {
  if (e.key === 'F2') {
    e.preventDefault()
    const input = searchInputWrap.value?.querySelector('input')
    input?.focus()
  } else if (e.key === 'F4') {
    e.preventDefault()
    if (cart.lines.length > 0 && !checkoutOpen.value) {
      openCheckout()
    }
  } else if (e.key === 'Escape' && checkoutOpen.value) {
    checkoutOpen.value = false
  }
}

onMounted(() => {
  void loadCatalog()
  window.addEventListener('keydown', onGlobalKeydown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
})

function handleBarcodeEnter() {
  const code = search.value.trim()
  if (!code) return
  const exact = products.value.find(
    (p) => p.barcode?.toLowerCase() === code.toLowerCase() || p.sku?.toLowerCase() === code.toLowerCase(),
  )
  if (exact) {
    handleAddProduct(exact)
    search.value = ''
  }
}

function handleAddProduct(product: ProductItem) {
  feedbackError.value = ''
  const res = cart.addProduct(product)
  if (!res.ok && res.error) {
    feedbackError.value = res.error
  }
}

function openCheckout() {
  if (cart.lines.length === 0) return
  feedbackError.value = ''
  offlineNotice.value = ''
  paymentMethod.value = 'cash'
  amountPaidInput.value = String(cart.grandTotal)
  notesInput.value = ''
  checkoutOpen.value = true
}

function setQuickCash(amount: number) {
  amountPaidInput.value = String(amount)
}

function createClientTxId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `ctx-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`
}

async function saveTransactionOffline(
  clientTxId: string,
  nowIso: string,
  paid: number,
): Promise<void> {
  const tenantId = auth.me?.tenant.id
  if (!tenantId) return

  const invoiceNo = `OFFLINE-${nowIso.slice(0, 10).replace(/-/g, '')}-${clientTxId.slice(0, 4).toUpperCase()}`
  const subtotal = cart.subtotal
  const discount = Math.min(cart.transactionDiscount, subtotal)
  const total = Math.max(0, subtotal - discount)
  const change = Math.max(0, paid - total)

  const localReceipt: TransactionRecord = {
    id: `offline-${clientTxId}`,
    invoice_number: invoiceNo,
    cashier_id: auth.me?.user.id || '',
    cashier_name: auth.me?.user.full_name || 'Kasir',
    subtotal,
    discount_amount: discount,
    tax_amount: 0,
    total_amount: total,
    amount_paid: paid,
    change_amount: change,
    payment_method: paymentMethod.value,
    status: 'paid',
    receipt_object_key: null,
    receipt_proxy_url: null,
    notes: notesInput.value || null,
    transacted_at: nowIso,
    voided_at: null,
    items: cart.lines.map((l, idx) => ({
      id: `off-item-${idx}`,
      product_id: l.product.id,
      product_name_snapshot: l.product.product_name,
      unit_snapshot: l.product.unit,
      qty: l.qty,
      unit_price: l.product.selling_price,
      discount_amount: l.discountAmount,
      line_total: Math.max(0, l.product.selling_price * l.qty - l.discountAmount),
    })),
  }

  const lineInputs = cart.lines.map((l) => ({
    product_id: l.product.id,
    qty: l.qty,
    discount_amount: l.discountAmount,
  }))

  await offline.enqueue({
    client_tx_id: clientTxId,
    tenant_id: tenantId,
    payload: {
      client_tx_id: clientTxId,
      transacted_at: nowIso,
      items: lineInputs,
      discount_amount: discount,
      tax_amount: 0,
      payment_method: paymentMethod.value,
      amount_paid: paid,
      notes: notesInput.value || null,
    },
    local_receipt: localReceipt,
    sync_status: 'pending',
    created_at: nowIso,
  })

  await decrementCachedProductStock(lineInputs)
  for (const line of cart.lines) {
    const target = products.value.find((p) => p.id === line.product.id)
    if (target) {
      target.current_stock = Math.max(0, target.current_stock - line.qty)
    }
  }

  lastTransaction.value = localReceipt
  cart.clear()
  checkoutOpen.value = false
  receiptOpen.value = true
  offlineNotice.value = `Transaksi ${invoiceNo} disimpan di antrean offline dan akan otomatis disinkronkan saat internet kembali.`
}

async function submitCheckout() {
  feedbackError.value = ''
  if (paymentMethod.value === 'cash' && amountPaidNum.value < cart.grandTotal) {
    feedbackError.value = 'Nominal tunai kurang dari total belanja.'
    return
  }

  const clientTxId = createClientTxId()
  const nowIso = new Date().toISOString()
  const paid = paymentMethod.value === 'cash' ? amountPaidNum.value : cart.grandTotal

  submitting.value = true
  try {
    if (!offline.isOnline) {
      await saveTransactionOffline(clientTxId, nowIso, paid)
      return
    }

    const res = await api.post<TransactionRecord>('/pos/transactions', {
      client_tx_id: clientTxId,
      transacted_at: nowIso,
      items: cart.lines.map((l) => ({
        product_id: l.product.id,
        qty: l.qty,
        discount_amount: l.discountAmount,
      })),
      discount_amount: cart.transactionDiscount,
      tax_amount: 0,
      payment_method: paymentMethod.value,
      amount_paid: paid,
      notes: notesInput.value || null,
    })

    lastTransaction.value = res.data
    cart.clear()
    checkoutOpen.value = false
    receiptOpen.value = true
    await loadCatalog()
  } catch (err) {
    if (axios.isAxiosError(err) && !err.response) {
      await saveTransactionOffline(clientTxId, nowIso, paid)
    } else {
      feedbackError.value = extractApiError(err, 'Gagal memproses transaksi.').message
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
    <div class="space-y-4 lg:col-span-7 xl:col-span-8">
      <Alert v-if="usingCachedCatalog || !offline.isOnline" variant="warning" class="flex items-center gap-2">
        <WifiOff class="h-4 w-4 shrink-0" />
        <span>
          <strong>Mode Offline Aktif:</strong> Menampilkan katalog lokal tersimpan. Transaksi kasir
          &amp; cetak struk thermal tetap berjalan normal dan disinkronkan saat internet pulih.
        </span>
      </Alert>

      <Alert v-if="offlineNotice" variant="success">
        {{ offlineNotice }}
      </Alert>

      <div ref="searchInputWrap" class="relative flex-1">
        <Search class="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          v-model="search"
          class="pl-9 pr-14"
          placeholder="Scan barcode atau ketik nama barang lalu Enter..."
          @keydown.enter.prevent="handleBarcodeEnter"
        />
        <kbd
          class="pointer-events-none absolute right-2.5 top-1.5 rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
        >
          F2
        </kbd>
      </div>

      <div class="flex flex-wrap gap-1.5">
        <Button
          size="sm"
          :variant="selectedCategory === 'all' ? 'default' : 'outline'"
          @click="selectedCategory = 'all'"
        >
          Semua Barang
        </Button>
        <Button
          v-for="cat in categories"
          :key="cat.id"
          size="sm"
          :variant="selectedCategory === cat.id ? 'default' : 'outline'"
          @click="selectedCategory = cat.id"
        >
          {{ cat.category_name }}
        </Button>
      </div>

      <Alert v-if="feedbackError" variant="destructive">
        {{ feedbackError }}
      </Alert>

      <div v-if="loading" class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        <Card v-for="i in 8" :key="i" class="h-36 animate-pulse bg-muted/60" />
      </div>

      <div
        v-else-if="filteredProducts.length === 0"
        class="rounded-xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted-foreground"
      >
        Tidak ada produk yang cocok. Tambahkan barang di menu <strong>Produk &amp; Kategori</strong>.
      </div>

      <div v-else class="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        <button
          v-for="product in filteredProducts"
          :key="product.id"
          type="button"
          :disabled="product.current_stock <= 0"
          class="group flex flex-col justify-between rounded-xl border border-border bg-card p-3.5 text-left transition-all hover:border-primary hover:shadow-xs disabled:opacity-50 cursor-pointer"
          @click="handleAddProduct(product)"
        >
          <div>
            <div class="mb-2.5 flex items-start justify-between gap-2">
              <div
                v-if="product.img_url"
                class="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-border bg-muted"
              >
                <img
                  :src="resolveBackendUrl(product.img_url)"
                  :alt="product.product_name"
                  class="h-full w-full object-cover"
                />
              </div>
              <div
                v-else
                :class="[
                  'flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-xs font-bold',
                  getMonogramClasses(product.product_name),
                ]"
              >
                {{ getProductMonogram(product.product_name) }}
              </div>

              <span class="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground tabular-nums">
                <span
                  :class="[
                    'h-2 w-2 rounded-full',
                    product.current_stock === 0
                      ? 'bg-red-600'
                      : product.current_stock <= 5
                        ? 'bg-amber-500'
                        : 'bg-emerald-500',
                  ]"
                />
                {{ product.current_stock }} {{ product.unit }}
              </span>
            </div>

            <p class="line-clamp-2 text-sm font-semibold leading-snug text-foreground">
              {{ product.product_name }}
            </p>
            <p v-if="product.product_size" class="mt-0.5 text-xs text-muted-foreground">
              {{ product.product_size }}
            </p>
          </div>

          <div class="mt-3 border-t border-border pt-2 flex items-center justify-between">
            <span class="text-sm font-bold text-primary tabular-nums">
              {{ formatIDR(product.selling_price) }}
            </span>
            <span class="text-xs font-medium text-primary opacity-0 group-hover:opacity-100">
              + Tambah
            </span>
          </div>
        </button>
      </div>
    </div>

    <!-- Right Column: Cart -->
    <Card class="flex h-fit flex-col overflow-hidden lg:sticky lg:top-4 lg:col-span-5 xl:col-span-4">
      <div class="flex items-center justify-between border-b border-border bg-slate-50 px-4 py-3">
        <div class="flex items-center gap-2">
          <ShoppingCart class="h-4 w-4 text-primary" />
          <h2 class="text-sm font-bold">Nota Kasir Aktif</h2>
        </div>
        <Badge variant="outline" class="tabular-nums">{{ cart.totalQty }} unit</Badge>
      </div>

      <div class="p-4">
        <div v-if="cart.lines.length === 0" class="py-12 text-center text-xs text-muted-foreground">
          Belum ada item di nota. Klik barang di sebelah kiri atau scan barcode.
        </div>

        <div v-else class="max-h-[44vh] divide-y divide-border overflow-y-auto pr-1">
          <div
            v-for="line in cart.lines"
            :key="line.product.id"
            class="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
          >
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">{{ line.product.product_name }}</p>
              <p class="text-xs text-muted-foreground tabular-nums">
                {{ formatIDR(line.product.selling_price) }} &times; {{ line.qty }}
              </p>
            </div>

            <div class="flex items-center gap-1">
              <Button
                size="icon"
                variant="outline"
                class="h-7 w-7"
                @click="cart.updateQty(line.product.id, line.qty - 1)"
              >
                <Minus class="h-3 w-3" />
              </Button>
              <span class="w-7 text-center text-xs font-bold tabular-nums">
                {{ line.qty }}
              </span>
              <Button
                size="icon"
                variant="outline"
                class="h-7 w-7"
                @click="handleAddProduct(line.product)"
              >
                <Plus class="h-3 w-3" />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                class="h-7 w-7 text-destructive"
                @click="cart.removeProduct(line.product.id)"
              >
                <Trash2 class="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>

        <div class="mt-4 space-y-2.5 border-t border-dashed border-border pt-4">
          <div class="flex items-center justify-between text-xs">
            <span class="text-muted-foreground">Subtotal</span>
            <span class="font-medium tabular-nums">{{ formatIDR(cart.subtotal) }}</span>
          </div>

          <div class="flex items-center justify-between gap-3 text-xs">
            <span class="text-muted-foreground">Diskon Nota (Rp)</span>
            <Input
              type="number"
              min="0"
              class="h-8 w-28 text-right tabular-nums"
              :model-value="String(cart.transactionDiscount)"
              @update:model-value="(v) => (cart.transactionDiscount = Math.max(0, Number(v) || 0))"
            />
          </div>

          <div class="flex items-center justify-between border-t border-border pt-3">
            <span class="text-sm font-bold">Total Tagihan</span>
            <span class="font-display text-xl font-bold text-primary tabular-nums">
              {{ formatIDR(cart.grandTotal) }}
            </span>
          </div>

          <div class="grid grid-cols-3 gap-2 pt-2">
            <Button variant="outline" :disabled="cart.lines.length === 0" @click="cart.clear()">
              Reset
            </Button>
            <Button
              class="col-span-2 justify-between"
              size="lg"
              :disabled="cart.lines.length === 0"
              @click="openCheckout"
            >
              <span>Bayar Sekarang</span>
              <kbd class="rounded bg-white/20 px-1.5 py-0.5 font-mono text-[10px]">F4</kbd>
            </Button>
          </div>
        </div>
      </div>
    </Card>

    <Dialog
      :open="checkoutOpen"
      @update:open="(v) => (checkoutOpen = v)"
      title="Selesaikan Pembayaran"
      description="Pilih metode pembayaran dan periksa uang kembalian."
    >
      <div class="space-y-4">
        <div class="rounded-lg border border-border bg-slate-50 p-4 text-center">
          <p class="text-xs font-medium text-muted-foreground">Total Tagihan</p>
          <p class="mt-1 font-display text-3xl font-bold text-primary tabular-nums">
            {{ formatIDR(cart.grandTotal) }}
          </p>
        </div>

        <div class="space-y-1.5">
          <Label>Metode Pembayaran</Label>
          <div class="grid grid-cols-3 gap-2">
            <Button
              :variant="paymentMethod === 'cash' ? 'default' : 'outline'"
              @click="paymentMethod = 'cash'"
            >
              Tunai
            </Button>
            <Button
              :variant="paymentMethod === 'qris' ? 'default' : 'outline'"
              @click="paymentMethod = 'qris'"
            >
              QRIS
            </Button>
            <Button
              :variant="paymentMethod === 'transfer' ? 'default' : 'outline'"
              @click="paymentMethod = 'transfer'"
            >
              Transfer
            </Button>
          </div>
        </div>

        <div v-if="paymentMethod === 'cash'" class="space-y-2">
          <Label for="amountPaid">Uang Diterima (Rp)</Label>
          <Input
            id="amountPaid"
            type="number"
            class="tabular-nums"
            v-model="amountPaidInput"
            min="0"
          />
          <div class="flex flex-wrap gap-1.5">
            <Button size="sm" variant="outline" @click="setQuickCash(cart.grandTotal)">Uang Pas</Button>
            <Button size="sm" variant="outline" @click="setQuickCash(20000)">20.000</Button>
            <Button size="sm" variant="outline" @click="setQuickCash(50000)">50.000</Button>
            <Button size="sm" variant="outline" @click="setQuickCash(100000)">100.000</Button>
          </div>
          <div class="flex justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">
            <span>Kembalian</span>
            <span class="tabular-nums">{{ formatIDR(changeAmount) }}</span>
          </div>
        </div>

        <div class="space-y-1.5">
          <Label for="txNotes">Catatan (Opsional)</Label>
          <Input id="txNotes" v-model="notesInput" placeholder="Contoh: Titip belanja Bu RT" />
        </div>

        <Alert v-if="feedbackError" variant="destructive">
          {{ feedbackError }}
        </Alert>

        <Button class="w-full" size="lg" :disabled="submitting" @click="submitCheckout">
          {{
            submitting
              ? 'Menyimpan Transaksi...'
              : offline.isOnline
                ? 'Simpan & Cetak Struk'
                : 'Simpan Offline & Cetak Struk'
          }}
        </Button>
      </div>
    </Dialog>

    <ReceiptModal
      :open="receiptOpen"
      @update:open="(v) => (receiptOpen = v)"
      :transaction="lastTransaction"
    />
  </div>
</template>
