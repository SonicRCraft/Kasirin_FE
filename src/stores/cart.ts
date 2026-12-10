import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import type { ProductItem } from '@/types/api'

export interface CartLine {
  product: ProductItem
  qty: number
  discountAmount: number
}

export const useCartStore = defineStore('cart', () => {
  const lines = ref<CartLine[]>([])
  const transactionDiscount = ref(0)

  const subtotal = computed(() =>
    lines.value.reduce((acc, item) => {
      const lineTotal = Math.max(0, item.product.selling_price * item.qty - item.discountAmount)
      return acc + lineTotal
    }, 0),
  )

  const grandTotal = computed(() => Math.max(0, subtotal.value - transactionDiscount.value))
  const totalQty = computed(() => lines.value.reduce((acc, item) => acc + item.qty, 0))

  function addProduct(product: ProductItem): { ok: boolean; error?: string } {
    if (product.current_stock <= 0) {
      return { ok: false, error: `Stok '${product.product_name}' habis.` }
    }
    const existing = lines.value.find((l) => l.product.id === product.id)
    if (existing) {
      if (existing.qty + 1 > product.current_stock) {
        return {
          ok: false,
          error: `Stok '${product.product_name}' hanya tersisa ${product.current_stock} ${product.unit}.`,
        }
      }
      existing.qty += 1
      return { ok: true }
    }
    lines.value.push({ product, qty: 1, discountAmount: 0 })
    return { ok: true }
  }

  function updateQty(productId: string, newQty: number): { ok: boolean; error?: string } {
    const idx = lines.value.findIndex((l) => l.product.id === productId)
    if (idx === -1) return { ok: true }
    if (newQty <= 0) {
      lines.value.splice(idx, 1)
      return { ok: true }
    }
    const item = lines.value[idx]
    if (newQty > item.product.current_stock) {
      return {
        ok: false,
        error: `Stok '${item.product.product_name}' maksimal ${item.product.current_stock} ${item.product.unit}.`,
      }
    }
    item.qty = newQty
    return { ok: true }
  }

  function removeProduct(productId: string) {
    lines.value = lines.value.filter((l) => l.product.id !== productId)
  }

  function clear() {
    lines.value = []
    transactionDiscount.value = 0
  }

  return {
    lines,
    transactionDiscount,
    subtotal,
    grandTotal,
    totalQty,
    addProduct,
    updateQty,
    removeProduct,
    clear,
  }
})
