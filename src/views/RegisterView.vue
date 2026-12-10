<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BrandLogo from '@/components/BrandLogo.vue'
import Alert from '@/components/ui/Alert.vue'
import Button from '@/components/ui/Button.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import Select from '@/components/ui/Select.vue'
import { extractApiError } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()

const tenantName = ref('')
const businessType = ref('kelontong')
const phone = ref('')
const address = ref('')
const fullName = ref('')
const username = ref('')
const email = ref('')
const password = ref('')
const planCode = ref<'biasa' | 'premium'>('biasa')

const loading = ref(false)
const errorMsg = ref('')

onMounted(() => {
  const qPlan = route.query.plan
  if (qPlan === 'premium' || qPlan === 'biasa') {
    planCode.value = qPlan
  }
})

async function onSubmit() {
  errorMsg.value = ''
  loading.value = true
  try {
    await auth.register({
      tenant_name: tenantName.value,
      business_type: businessType.value,
      phone: phone.value || undefined,
      address: address.value || undefined,
      full_name: fullName.value,
      username: username.value,
      email: email.value,
      password: password.value,
      plan_code: planCode.value,
    })
    router.push('/dashboard')
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Registrasi gagal.').message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="grid min-h-screen lg:grid-cols-12">
    <div class="hidden flex-col justify-between bg-[#0F172A] p-10 text-slate-100 lg:col-span-4 lg:flex">
      <div class="flex items-center gap-3">
        <BrandLogo class="h-9 w-9" inverted />
        <div>
          <p class="font-display text-base font-bold tracking-tight text-white">Kasirin</p>
          <p class="text-xs text-slate-400">Setup Toko Baru</p>
        </div>
      </div>

      <div class="space-y-5">
        <h2 class="font-display text-2xl font-bold leading-snug text-white">
          Toko siap dipakai kasir dalam kurang dari 2 menit.
        </h2>
        <div class="space-y-3 border-t border-slate-800 pt-5 text-xs text-slate-300">
          <div class="flex justify-between">
            <span>Paket Biasa</span>
            <span class="font-semibold text-white">Maks 5 User · Rp 49rb/bln</span>
          </div>
          <div class="flex justify-between">
            <span>Paket Premium</span>
            <span class="font-semibold text-blue-400">Maks 15 User + EOQ/ROP · Rp 149rb/bln</span>
          </div>
          <div class="flex justify-between">
            <span>Masa Trial</span>
            <span class="font-semibold text-emerald-400">14 Hari Penuh</span>
          </div>
        </div>
      </div>

      <p class="text-xs text-slate-500">Kategori awal otomatis dibuatkan saat registrasi</p>
    </div>

    <div class="flex items-center justify-center bg-background p-6 py-10 sm:p-10 lg:col-span-8">
      <div class="w-full max-w-xl space-y-6">
        <div class="flex items-center gap-2.5 lg:hidden">
          <BrandLogo class="h-8 w-8" />
          <span class="font-display text-lg font-bold">Kasirin</span>
        </div>

        <div>
          <h1 class="font-display text-2xl font-bold tracking-tight text-foreground">
            Daftarkan Toko Anda
          </h1>
          <p class="mt-1 text-sm text-muted-foreground">
            Isi profil toko dan akun Pemilik (Owner) untuk memulai masa trial 14 hari.
          </p>
        </div>

        <Alert v-if="errorMsg" variant="destructive">
          {{ errorMsg }}
        </Alert>

        <form class="space-y-4" @submit.prevent="onSubmit">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="space-y-1.5">
              <Label for="tenantName">Nama Toko / Warung</Label>
              <Input id="tenantName" v-model="tenantName" placeholder="Toko Berkah Jaya" required />
            </div>
            <div class="space-y-1.5">
              <Label for="businessType">Jenis Usaha</Label>
              <Select id="businessType" v-model="businessType">
                <option value="kelontong">Toko Kelontong</option>
                <option value="sembako">Warung Sembako</option>
                <option value="minimarket">Minimarket UMKM</option>
                <option value="lainnya">Ritel Lainnya</option>
              </Select>
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="space-y-1.5">
              <Label for="phone">No. HP / WhatsApp Toko</Label>
              <Input id="phone" v-model="phone" placeholder="08123456789" />
            </div>
            <div class="space-y-1.5">
              <Label for="planCode">Pilih Paket Awal</Label>
              <Select id="planCode" v-model="planCode">
                <option value="biasa">Paket Biasa (Maks 5 User — Rp 49rb/bln)</option>
                <option value="premium">Paket Premium (Maks 15 User + EOQ/ROP — Rp 149rb/bln)</option>
              </Select>
            </div>
          </div>

          <div class="space-y-1.5">
            <Label for="address">Alamat Toko (untuk Header Struk)</Label>
            <Input id="address" v-model="address" placeholder="Jl. Merdeka No. 12, Jakarta" />
          </div>

          <div class="border-t border-border pt-4">
            <p class="mb-3 text-xs font-semibold text-muted-foreground">Akun Pemilik (Owner)</p>
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div class="space-y-1.5">
                <Label for="fullName">Nama Lengkap</Label>
                <Input id="fullName" v-model="fullName" placeholder="Budi Santoso" required />
              </div>
              <div class="space-y-1.5">
                <Label for="username">Username Login</Label>
                <Input id="username" v-model="username" placeholder="budiowner" required />
              </div>
            </div>

            <div class="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div class="space-y-1.5">
                <Label for="email">Email</Label>
                <Input id="email" type="email" v-model="email" placeholder="budi@toko.id" required />
              </div>
              <div class="space-y-1.5">
                <Label for="password">Password (min 6 karakter)</Label>
                <Input id="password" type="password" v-model="password" placeholder="******" required />
              </div>
            </div>
          </div>

          <Button type="submit" class="w-full" size="lg" :disabled="loading">
            {{ loading ? 'Menyiapkan toko...' : 'Buat Toko & Masuk Dashboard' }}
          </Button>
        </form>

        <div class="border-t border-border pt-5 text-sm text-muted-foreground">
          Sudah punya akun?
          <router-link to="/login" class="font-semibold text-primary hover:underline">
            Masuk ke WebKasir
          </router-link>
        </div>
      </div>
    </div>
  </div>
</template>
