<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BrandLogo from '@/components/BrandLogo.vue'
import Alert from '@/components/ui/Alert.vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import { extractApiError } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const identifier = ref('')
const password = ref('')
const loading = ref(false)
const errorMsg = ref('')

async function onSubmit() {
  errorMsg.value = ''
  loading.value = true
  try {
    await auth.login(identifier.value, password.value)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/dashboard'
    router.push(redirect)
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal masuk. Periksa kembali kredensial Anda.').message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="grid min-h-screen lg:grid-cols-12">
    <!-- Left Brand Panel -->
    <div class="hidden flex-col justify-between bg-[#0F172A] p-10 text-slate-100 lg:col-span-5 lg:flex">
      <div class="flex items-center gap-3">
        <BrandLogo class="h-9 w-9" inverted />
        <div>
          <p class="font-display text-base font-bold tracking-tight text-white">Kasirin</p>
          <p class="text-xs text-slate-400">WebKasir &amp; Inventori UMKM</p>
        </div>
      </div>

      <div class="space-y-6">
        <h2 class="font-display text-3xl font-bold leading-tight tracking-tight text-white">
          Meja kasir lebih cepat, stok toko selalu terjaga.
        </h2>
        <p class="text-sm leading-relaxed text-slate-300">
          Masuk dengan akun Pemilik Toko, Kasir, atau Admin Gudang untuk melayani transaksi,
          mencetak struk 58/80mm, dan memantau stok kulakan.
        </p>

        <div class="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-2.5 text-xs">
          <div class="flex items-center justify-between border-b border-slate-800 pb-2">
            <span class="font-medium text-slate-400">Kesiapan Operasional</span>
            <span class="font-semibold text-emerald-400">Siap Shift</span>
          </div>
          <div class="flex justify-between text-slate-200">
            <span>Printer Thermal</span>
            <span class="font-medium">58mm &amp; 80mm</span>
          </div>
          <div class="flex justify-between text-slate-200">
            <span>Arsip Struk Digital</span>
            <span class="font-medium">MinIO PDF + WhatsApp</span>
          </div>
          <div class="flex justify-between text-slate-200">
            <span>Kontrol Kulakan (Premium)</span>
            <span class="font-medium">EOQ, ROP &amp; Audit Log</span>
          </div>
        </div>
      </div>

      <p class="text-xs text-slate-500">Multi-tenant Cloud POS · PostgreSQL &amp; MinIO S3</p>
    </div>

    <!-- Right Form Panel -->
    <div class="flex items-center justify-center bg-background p-6 sm:p-10 lg:col-span-7">
      <div class="w-full max-w-md space-y-6">
        <div class="flex items-center gap-2.5 lg:hidden">
          <BrandLogo class="h-8 w-8" />
          <span class="font-display text-lg font-bold">Kasirin</span>
        </div>

        <div>
          <h1 class="font-display text-2xl font-bold tracking-tight text-foreground">
            Masuk ke WebKasir
          </h1>
          <p class="mt-1 text-sm text-muted-foreground">
            Gunakan email atau username toko Anda untuk membuka kasir.
          </p>
        </div>

        <Alert v-if="errorMsg" variant="destructive">
          {{ errorMsg }}
        </Alert>

        <form class="space-y-4" @submit.prevent="onSubmit">
          <div class="space-y-1.5">
            <Label for="identifier">Email atau Username</Label>
            <Input
              id="identifier"
              v-model="identifier"
              placeholder="contoh: budi@tokomaju.id"
              required
            />
          </div>

          <div class="space-y-1.5">
            <Label for="password">Password</Label>
            <Input
              id="password"
              type="password"
              v-model="password"
              placeholder="Masukkan password"
              required
            />
          </div>

          <Button type="submit" size="lg" class="w-full" :disabled="loading">
            {{ loading ? 'Memverifikasi sesi...' : 'Masuk ke Kasir' }}
          </Button>
        </form>

        <div class="border-t border-border pt-5 text-sm text-muted-foreground">
          Belum punya akun toko?
          <router-link to="/register" class="font-semibold text-primary hover:underline">
            Daftarkan toko baru (Gratis 14 hari)
          </router-link>
        </div>
      </div>
    </div>
  </div>
</template>
