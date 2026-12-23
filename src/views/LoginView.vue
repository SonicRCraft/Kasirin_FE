<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Eye, EyeOff } from 'lucide-vue-next'
import BrandLogo from '@/components/BrandLogo.vue'
import Alert from '@/components/ui/Alert.vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import { extractApiError, LANDING_PAGE_URL } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const identifier = ref('')
const password = ref('')
const showPassword = ref(false)
const loading = ref(false)
const errorMsg = ref('')
const showPlanCta = ref(false)
const redirectTenantUrl = ref('')

const hostname = typeof window !== 'undefined' ? window.location.hostname : ''
const isAdminHost = computed(() => hostname === 'app.kioshub.my.id')
const tenantHostLabel = computed(() => {
  if (!hostname || hostname === 'localhost' || hostname === '127.0.0.1' || isAdminHost.value) {
    return ''
  }
  return hostname
})

onMounted(() => {
  if (route.query.reason === 'subscription_inactive') {
    errorMsg.value =
      'Toko Anda belum memiliki paket uji coba atau langganan aktif. Silakan pilih paket & selesaikan pembayaran di halaman utama KiosHub terlebih dahulu.'
    showPlanCta.value = true
  } else if (route.query.reason === 'admin_host_only') {
    errorMsg.value =
      'Alamat app.kioshub.my.id khusus untuk SuperAdmin & Development. Silakan masuk melalui subdomain toko Anda.'
  }
})

async function onSubmit() {
  errorMsg.value = ''
  showPlanCta.value = false
  redirectTenantUrl.value = ''
  loading.value = true
  try {
    await auth.login(identifier.value, password.value)
    if (isAdminHost.value && auth.roleCode !== 'superadmin') {
      const slug = auth.me?.tenant.slug
      auth.clearSession()
      if (slug) {
        const target = `https://${slug}.kioshub.my.id/login`
        redirectTenantUrl.value = target
        errorMsg.value = `Alamat app.kioshub.my.id khusus untuk SuperAdmin & Development. Silakan masuk melalui subdomain toko Anda (${slug}.kioshub.my.id).`
        setTimeout(() => {
          window.location.href = target
        }, 1200)
      } else {
        errorMsg.value = 'Alamat app.kioshub.my.id khusus untuk SuperAdmin & Development.'
      }
      return
    }
    const defaultTarget = auth.roleCode === 'superadmin' ? '/admin' : '/dashboard'
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : defaultTarget
    router.push(redirect)
  } catch (err) {
    const parsed = extractApiError(err, 'Gagal masuk. Periksa kembali kredensial Anda.')
    errorMsg.value = parsed.message
    if (parsed.code === 'PAYMENT_REQUIRED' || parsed.code === 'SUBSCRIPTION_EXPIRED' || parsed.code === 'NO_SUBSCRIPTION') {
      showPlanCta.value = true
    }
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
          <p class="font-display text-base font-bold tracking-tight text-white">KiosHub</p>
          <p class="text-xs text-slate-400">
            {{ isAdminHost ? 'Portal SuperAdmin & Development' : 'WebKasir & Inventori UMKM' }}
          </p>
        </div>
      </div>

      <div class="space-y-6">
        <h2 class="font-display text-3xl font-bold leading-tight tracking-tight text-white">
          {{
            isAdminHost
              ? 'Pusat kendali platform & pengujian penuh seluruh fitur KiosHub.'
              : 'Meja kasir lebih cepat, stok toko selalu terjaga.'
          }}
        </h2>
        <p class="text-sm leading-relaxed text-slate-300">
          {{
            isAdminHost
              ? 'Masuk menggunakan akun SuperAdmin KiosHub untuk verifikasi pembayaran tenant, manajemen sistem, dan akses penuh semua modul.'
              : 'Masuk dengan akun Pemilik Toko, Kasir, atau Admin Gudang yang sudah aktif paket Uji Coba atau Langganan untuk melayani transaksi dan memantau stok kulakan.'
          }}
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
          <span class="font-display text-lg font-bold">KiosHub</span>
        </div>

        <div>
          <h1 class="font-display text-2xl font-bold tracking-tight text-foreground">
            {{ isAdminHost ? 'Portal SuperAdmin & Development' : 'Masuk ke KiosHub WebKasir' }}
          </h1>
          <p class="mt-1 text-sm text-muted-foreground">
            <template v-if="isAdminHost">
              Alamat khusus SuperAdmin KiosHub. Pelanggan toko silakan masuk melalui subdomain kios masing-masing.
            </template>
            <template v-else-if="tenantHostLabel">
              Masuk ke toko <strong class="font-mono text-primary">{{ tenantHostLabel }}</strong> menggunakan akun Anda.
            </template>
            <template v-else>
              Gunakan email atau username toko Anda yang sudah terdaftar dan aktif.
            </template>
          </p>
        </div>

        <Alert v-if="errorMsg" variant="destructive">
          <div class="space-y-2">
            <p>{{ errorMsg }}</p>
            <a
              v-if="redirectTenantUrl"
              :href="redirectTenantUrl"
              class="inline-block font-semibold underline"
            >
              Buka Alamat Toko Sekarang &rarr;
            </a>
            <a
              v-else-if="showPlanCta"
              :href="`${LANDING_PAGE_URL}/#harga`"
              target="_blank"
              rel="noopener noreferrer"
              class="inline-block font-semibold underline"
            >
              Pilih Paket / Uji Coba di Halaman KiosHub &rarr;
            </a>
          </div>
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
            <div class="relative">
              <Input
                id="password"
                :type="showPassword ? 'text' : 'password'"
                v-model="password"
                class="pr-10"
                placeholder="Masukkan password"
                required
              />
              <button
                type="button"
                class="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground cursor-pointer"
                :aria-label="showPassword ? 'Sembunyikan password' : 'Lihat password'"
                @click="showPassword = !showPassword"
              >
                <EyeOff v-if="showPassword" class="h-4 w-4" />
                <Eye v-else class="h-4 w-4" />
              </button>
            </div>
          </div>

          <Button type="submit" size="lg" class="w-full" :disabled="loading">
            {{ loading ? 'Memverifikasi sesi...' : isAdminHost ? 'Masuk Portal SuperAdmin' : 'Masuk ke Kasir' }}
          </Button>
        </form>

        <div v-if="!isAdminHost" class="border-t border-border pt-5 text-sm text-muted-foreground">
          Belum punya akun toko atau belum memilih paket?
          <a
            :href="`${LANDING_PAGE_URL}/#harga`"
            target="_blank"
            rel="noopener noreferrer"
            class="font-semibold text-primary hover:underline"
          >
            Pilih Paket &amp; Daftar di Halaman KiosHub
          </a>
        </div>
      </div>
    </div>
  </div>
</template>
