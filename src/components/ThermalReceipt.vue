<script setup lang="ts">
import { computed } from 'vue'
import { resolveBackendUrl } from '@/lib/api'
import { formatDateTimeID, formatIDR } from '@/lib/utils'
import type { TenantSummary, TransactionRecord } from '@/types/api'

const props = withDefaults(
  defineProps<{
    tenant: TenantSummary
    transaction: TransactionRecord
    paperSize?: '58mm' | '80mm'
    showLogo?: boolean
  }>(),
  {
    paperSize: '80mm',
    showLogo: true,
  },
)

const logoSrc = computed(() => (props.showLogo ? resolveBackendUrl(props.tenant.logo_url) : ''))
</script>

<template>
  <div
    id="thermal-receipt-print-area"
    :class="[
      'mx-auto rounded-lg border border-dashed border-border bg-white p-4 font-mono text-xs text-slate-900 shadow-xs',
      props.paperSize === '58mm' ? 'w-[230px] paper-58mm' : 'w-[300px]',
    ]"
  >
    <div class="text-center">
      <img
        v-if="logoSrc"
        :src="logoSrc"
        alt="Logo Toko"
        class="mx-auto mb-2 h-12 w-12 rounded object-contain"
      />
      <p class="text-sm font-bold uppercase tracking-wide">{{ props.tenant.tenant_name }}</p>
      <p v-if="props.tenant.address" class="mt-0.5 text-[11px] leading-tight text-slate-600">
        {{ props.tenant.address }}
      </p>
      <p v-if="props.tenant.phone" class="text-[11px] text-slate-600">Telp: {{ props.tenant.phone }}</p>
    </div>

    <div class="my-2.5 border-t border-dashed border-slate-400" />

    <div class="space-y-0.5 text-[11px]">
      <div class="flex justify-between">
        <span class="text-slate-500">No. Struk</span>
        <span class="font-semibold">{{ props.transaction.invoice_number }}</span>
      </div>
      <div class="flex justify-between">
        <span class="text-slate-500">Waktu</span>
        <span>{{ formatDateTimeID(props.transaction.transacted_at) }}</span>
      </div>
      <div class="flex justify-between">
        <span class="text-slate-500">Kasir</span>
        <span>{{ props.transaction.cashier_name }}</span>
      </div>
    </div>

    <div class="my-2.5 border-t border-dashed border-slate-400" />

    <div class="space-y-2">
      <div v-for="item in props.transaction.items" :key="item.id">
        <p class="font-semibold leading-tight">{{ item.product_name_snapshot }}</p>
        <div class="flex justify-between text-[11px] text-slate-700">
          <span>{{ item.qty }} {{ item.unit_snapshot }} x {{ formatIDR(item.unit_price) }}</span>
          <span class="font-medium text-slate-900">{{ formatIDR(item.line_total) }}</span>
        </div>
      </div>
    </div>

    <div class="my-2.5 border-t border-dashed border-slate-400" />

    <div class="space-y-1 text-[11px]">
      <div class="flex justify-between">
        <span>Subtotal</span>
        <span>{{ formatIDR(props.transaction.subtotal) }}</span>
      </div>
      <div v-if="props.transaction.discount_amount > 0" class="flex justify-between text-rose-600">
        <span>Diskon</span>
        <span>-{{ formatIDR(props.transaction.discount_amount) }}</span>
      </div>
      <div class="flex justify-between pt-1 text-sm font-bold">
        <span>TOTAL</span>
        <span>{{ formatIDR(props.transaction.total_amount) }}</span>
      </div>
      <div class="flex justify-between">
        <span>Bayar ({{ props.transaction.payment_method.toUpperCase() }})</span>
        <span>{{ formatIDR(props.transaction.amount_paid) }}</span>
      </div>
      <div class="flex justify-between">
        <span>Kembalian</span>
        <span>{{ formatIDR(props.transaction.change_amount) }}</span>
      </div>
    </div>

    <div class="my-2.5 border-t border-dashed border-slate-400" />

    <div class="text-center text-[11px] text-slate-600">
      <p class="italic">{{ props.tenant.receipt_footer || 'Terima kasih sudah berbelanja!' }}</p>
      <p class="mt-1 text-[10px] text-slate-400">Powered by Kasirin</p>
    </div>
  </div>
</template>
