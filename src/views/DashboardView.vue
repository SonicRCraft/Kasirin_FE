<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { AlertTriangle, ArrowUpRight, BellRing } from 'lucide-vue-next'
import Badge from '@/components/ui/Badge.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Table from '@/components/ui/Table.vue'
import { api } from '@/lib/api'
import { formatIDR } from '@/lib/utils'
import { useAuthStore } from '@/stores/auth'
import type { DashboardSummary } from '@/types/api'

const auth = useAuthStore()
const loading = ref(true)
const summary = ref<DashboardSummary | null>(null)

const maxTrendRevenue = computed(() => {
  if (!summary.value?.daily_trend.length) return 1
  return Math.max(1, ...summary.value.daily_trend.map((d) => d.revenue))
})

const totalMonthPayment = computed(() => {
  if (!summary.value?.payment_breakdown.length) return 1
  return Math.max(
    1,
    summary.value.payment_breakdown.reduce((acc, item) => acc + item.total, 0),
  )
})

onMounted(async () => {
  try {
    const res = await api.get<DashboardSummary>('/dashboard/summary')
    summary.value = res.data
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="space-y-6">
    <div v-if="loading" class="h-28 animate-pulse rounded-xl border border-border bg-card" />

    <template v-else-if="summary">
      <!-- Unified Metric Strip -->
      <Card class="overflow-hidden">
        <div class="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-y-0 sm:divide-x lg:grid-cols-4">
          <div class="p-5">
            <p class="text-xs font-medium text-muted-foreground">Omzet Hari Ini</p>
            <p class="mt-2 font-display text-2xl font-bold text-foreground tabular-nums">
              {{ formatIDR(summary.today_revenue) }}
            </p>
            <p class="mt-1 text-xs text-muted-foreground tabular-nums">
              {{ summary.today_transactions }} nota · {{ summary.today_items_sold }} item terjual
            </p>
          </div>

          <div class="p-5">
            <p class="text-xs font-medium text-muted-foreground">Omzet Bulan Ini</p>
            <p class="mt-2 font-display text-2xl font-bold text-foreground tabular-nums">
              {{ formatIDR(summary.month_revenue) }}
            </p>
            <p class="mt-1 text-xs text-muted-foreground tabular-nums">
              {{ summary.month_transactions }} transaksi lunas
            </p>
          </div>

          <div class="p-5">
            <p class="text-xs font-medium text-muted-foreground">
              {{ auth.isPremium ? 'Estimasi Laba Kotor (Bulan)' : 'Rata-Rata Belanja' }}
            </p>
            <p class="mt-2 font-display text-2xl font-bold text-emerald-600 tabular-nums">
              {{
                auth.isPremium && summary.gross_profit_month !== null
                  ? formatIDR(summary.gross_profit_month)
                  : formatIDR(summary.today_avg_basket)
              }}
            </p>
            <p class="mt-1 text-xs text-muted-foreground tabular-nums">
              {{
                auth.isPremium
                  ? `Rata-rata nota ${formatIDR(summary.today_avg_basket)}`
                  : 'Rata-rata nilai struk hari ini'
              }}
            </p>
          </div>

          <div class="p-5">
            <p class="text-xs font-medium text-muted-foreground">
              {{ auth.isPremium ? 'Nilai Aset Stok (HPP)' : 'Total Katalog Aktif' }}
            </p>
            <p class="mt-2 font-display text-2xl font-bold text-primary tabular-nums">
              {{
                auth.isPremium && summary.inventory_asset_value !== null
                  ? formatIDR(summary.inventory_asset_value)
                  : `${summary.total_products} Produk`
              }}
            </p>
            <p class="mt-1 text-xs text-muted-foreground tabular-nums">
              {{
                auth.isPremium
                  ? `${summary.total_products} produk · ${summary.open_rop_alerts_count} alert ROP`
                  : 'Upgrade Premium untuk laba & EOQ'
              }}
            </p>
          </div>
        </div>
      </Card>

      <!-- Premium ROP Alert Strip -->
      <Card
        v-if="auth.isPremium && summary.rop_alerts.length > 0"
        class="overflow-hidden border-amber-200"
      >
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-5 py-3">
          <div class="flex items-center gap-2 text-amber-900">
            <BellRing class="h-4 w-4 text-amber-600" />
            <h2 class="text-sm font-bold">
              Barang Perlu Kulakan (Menyentuh Batas ROP)
            </h2>
          </div>
          <router-link to="/inventory/eoq-rop">
            <Button size="sm" variant="outline">Kelola EOQ &amp; Buat PO</Button>
          </router-link>
        </div>
        <div class="divide-y divide-border">
          <div
            v-for="a in summary.rop_alerts"
            :key="a.alert_id"
            class="flex items-center justify-between px-5 py-3 text-sm"
          >
            <div>
              <span class="font-medium">{{ a.product_name }}</span>
              <span class="ml-2 text-xs text-muted-foreground tabular-nums">
                Stok {{ a.current_stock }} / ROP {{ a.rop_level }} {{ a.unit }}
              </span>
            </div>
            <div class="flex items-center gap-2">
              <Badge :variant="a.alert_type === 'out_of_stock' ? 'destructive' : 'warning'">
                Saran EOQ: {{ a.recommended_eoq }} {{ a.unit }}
              </Badge>
            </div>
          </div>
        </div>
      </Card>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <!-- 7-day Trend -->
        <Card class="p-5 lg:col-span-8">
          <div class="mb-4 flex items-baseline justify-between border-b border-border pb-3">
            <div>
              <h2 class="text-sm font-bold">Tren Penjualan 7 Hari Terakhir</h2>
              <p class="text-xs text-muted-foreground">Rekap harian transaksi lunas</p>
            </div>
            <span class="text-xs font-medium text-muted-foreground">IDR / hari</span>
          </div>

          <div class="relative mt-4">
            <div class="pointer-events-none absolute inset-x-0 top-0 bottom-7 flex flex-col justify-between">
              <div class="border-b border-dashed border-border" />
              <div class="border-b border-dashed border-border" />
              <div class="border-b border-border" />
            </div>

            <div class="relative flex h-52 items-end gap-2 sm:gap-4 pt-4">
              <div
                v-for="point in summary.daily_trend"
                :key="point.date"
                class="group flex flex-1 flex-col items-center gap-2"
              >
                <div class="relative flex h-40 w-full items-end justify-center">
                  <div
                    class="w-full max-w-[44px] rounded-t-md bg-primary/85 transition-all group-hover:bg-primary"
                    :style="{ height: `${Math.max(4, (point.revenue / maxTrendRevenue) * 100)}%` }"
                    :title="`${point.date}: ${formatIDR(point.revenue)} (${point.transactions} nota)`"
                  />
                  <span
                    v-if="point.revenue > 0"
                    class="pointer-events-none absolute -top-6 hidden rounded-md bg-slate-900 px-2 py-0.5 text-[11px] font-medium text-white group-hover:block tabular-nums whitespace-nowrap"
                  >
                    {{ formatIDR(point.revenue) }}
                  </span>
                </div>
                <span class="text-xs text-muted-foreground tabular-nums">
                  {{ point.date.slice(5) }}
                </span>
              </div>
            </div>
          </div>
        </Card>

        <!-- Payment Breakdown -->
        <Card class="p-5 lg:col-span-4">
          <div class="mb-4 border-b border-border pb-3">
            <h2 class="text-sm font-bold">Komposisi Pembayaran</h2>
            <p class="text-xs text-muted-foreground">Akumulasi bulan berjalan</p>
          </div>

          <div v-if="summary.payment_breakdown.length === 0" class="py-12 text-center text-xs text-muted-foreground">
            Belum ada transaksi bulan ini.
          </div>

          <div v-else class="space-y-4">
            <div v-for="pm in summary.payment_breakdown" :key="pm.payment_method" class="space-y-1.5">
              <div class="flex items-center justify-between text-xs">
                <span class="font-semibold uppercase">{{ pm.payment_method }}</span>
                <span class="font-semibold tabular-nums">{{ formatIDR(pm.total) }}</span>
              </div>
              <div class="h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  class="h-full rounded-full bg-primary"
                  :style="{ width: `${Math.round((pm.total / totalMonthPayment) * 100)}%` }"
                />
              </div>
              <p class="text-[11px] text-muted-foreground tabular-nums">{{ pm.count }} transaksi</p>
            </div>
          </div>
        </Card>
      </div>

      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <!-- Top Products -->
        <Card class="overflow-hidden">
          <div class="flex items-center justify-between border-b border-border px-5 py-3.5">
            <h2 class="text-sm font-bold">Barang Paling Laku (30 Hari)</h2>
            <router-link
              to="/products"
              class="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              Katalog <ArrowUpRight class="h-3.5 w-3.5" />
            </router-link>
          </div>
          <div v-if="summary.top_products.length === 0" class="p-8 text-center text-xs text-muted-foreground">
            Belum ada data penjualan.
          </div>
          <Table v-else>
            <thead>
              <tr class="border-b border-border bg-slate-50 text-left text-xs font-semibold text-muted-foreground">
                <th class="px-5 py-2.5">Produk</th>
                <th class="px-4 py-2.5 text-right">Terjual</th>
                <th class="px-5 py-2.5 text-right">Omzet</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-border">
              <tr v-for="tp in summary.top_products" :key="tp.product_id">
                <td class="px-5 py-3 text-sm font-medium">{{ tp.product_name }}</td>
                <td class="px-4 py-3 text-right text-xs tabular-nums">
                  {{ tp.qty_sold }} {{ tp.unit }}
                </td>
                <td class="px-5 py-3 text-right text-sm font-semibold tabular-nums">
                  {{ formatIDR(tp.revenue) }}
                </td>
              </tr>
            </tbody>
          </Table>
        </Card>

        <!-- Low Stock Warning -->
        <Card class="overflow-hidden">
          <div class="flex items-center justify-between border-b border-border px-5 py-3.5">
            <div class="flex items-center gap-2">
              <AlertTriangle class="h-4 w-4 text-amber-600" />
              <h2 class="text-sm font-bold">Perhatian Stok (&le; 5 Unit)</h2>
            </div>
            <span class="text-xs text-muted-foreground tabular-nums">
              {{ summary.low_stock_products.length }} item
            </span>
          </div>
          <div v-if="summary.low_stock_products.length === 0" class="p-8 text-center text-xs text-muted-foreground">
            Semua stok produk di atas 5 unit.
          </div>
          <div v-else class="divide-y divide-border">
            <div
              v-for="item in summary.low_stock_products"
              :key="item.id"
              class="flex items-center justify-between px-5 py-3"
            >
              <span class="text-sm font-medium">{{ item.product_name }}</span>
              <Badge :variant="item.current_stock === 0 ? 'destructive' : 'warning'" class="tabular-nums">
                {{ item.current_stock }} {{ item.unit }}
              </Badge>
            </div>
          </div>
        </Card>
      </div>
    </template>
  </div>
</template>
