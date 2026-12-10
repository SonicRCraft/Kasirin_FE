<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ImagePlus, Save } from 'lucide-vue-next'
import Alert from '@/components/ui/Alert.vue'
import Button from '@/components/ui/Button.vue'
import Card from '@/components/ui/Card.vue'
import Input from '@/components/ui/Input.vue'
import Label from '@/components/ui/Label.vue'
import Select from '@/components/ui/Select.vue'
import { api, extractApiError, resolveBackendUrl } from '@/lib/api'
import { useAuthStore } from '@/stores/auth'
import type { TenantSummary } from '@/types/api'

const auth = useAuthStore()
const tenantName = ref('')
const businessType = ref('kelontong')
const phone = ref('')
const address = ref('')
const receiptFooter = ref('')
const logoUrl = ref<string | null>(null)
const saving = ref(false)
const successMsg = ref('')
const errorMsg = ref('')

onMounted(async () => {
  const res = await api.get<TenantSummary>('/tenant/profile')
  tenantName.value = res.data.tenant_name
  businessType.value = res.data.business_type
  phone.value = res.data.phone || ''
  address.value = res.data.address || ''
  receiptFooter.value = res.data.receipt_footer || ''
  logoUrl.value = res.data.logo_url
})

async function saveProfile() {
  successMsg.value = ''
  errorMsg.value = ''
  saving.value = true
  try {
    const res = await api.put<TenantSummary>('/tenant/profile', {
      tenant_name: tenantName.value,
      business_type: businessType.value,
      phone: phone.value || null,
      address: address.value || null,
      receipt_footer: receiptFooter.value || null,
    })
    if (auth.me) {
      auth.me.tenant = res.data
    }
    successMsg.value = 'Profil toko dan kop struk berhasil diperbarui.'
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal menyimpan profil toko.').message
  } finally {
    saving.value = false
  }
}

async function onUploadLogo(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  successMsg.value = ''
  errorMsg.value = ''
  try {
    const fd = new FormData()
    fd.append('file', file)
    const res = await api.post<TenantSummary>('/tenant/logo', fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    logoUrl.value = res.data.logo_url
    if (auth.me) {
      auth.me.tenant = res.data
    }
    successMsg.value = 'Logo toko berhasil diunggah ke MinIO.'
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal mengunggah logo.').message
  }
}
</script>

<template>
  <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
    <Card class="p-6 lg:col-span-7">
      <h2 class="mb-4 text-base font-bold">Profil Toko &amp; Pengaturan Struk</h2>

      <Alert v-if="successMsg" variant="success" class="mb-4">{{ successMsg }}</Alert>
      <Alert v-if="errorMsg" variant="destructive" class="mb-4">{{ errorMsg }}</Alert>

      <form class="space-y-4" @submit.prevent="saveProfile">
        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="space-y-1.5">
            <Label>Nama Toko</Label>
            <Input v-model="tenantName" required />
          </div>
          <div class="space-y-1.5">
            <Label>Jenis Usaha</Label>
            <Select v-model="businessType">
              <option value="kelontong">Toko Kelontong</option>
              <option value="sembako">Warung Sembako</option>
              <option value="minimarket">Minimarket UMKM</option>
              <option value="lainnya">Lainnya</option>
            </Select>
          </div>
        </div>

        <div class="space-y-1.5">
          <Label>Nomor Telepon / WhatsApp</Label>
          <Input v-model="phone" placeholder="08123456789" />
        </div>

        <div class="space-y-1.5">
          <Label>Alamat Toko (Tampil di Header Struk)</Label>
          <Input v-model="address" placeholder="Jl. Raya Pasar No. 10" />
        </div>

        <div class="space-y-1.5">
          <Label>Pesan Footer Struk</Label>
          <Input v-model="receiptFooter" placeholder="Terima kasih sudah berbelanja!" />
        </div>

        <div class="space-y-2 border-t border-border pt-4">
          <Label class="flex items-center gap-1.5">
            <ImagePlus class="h-4 w-4" /> Logo Toko (Tampil di Struk Paket Premium)
          </Label>
          <div class="flex items-center gap-4">
            <img
              v-if="logoUrl"
              :src="resolveBackendUrl(logoUrl)"
              alt="Logo Toko"
              class="h-14 w-14 rounded-lg border border-border object-contain p-1"
            />
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              class="text-xs text-muted-foreground file:mr-3 file:rounded-md file:border file:border-border file:bg-muted file:px-3 file:py-1.5"
              @change="onUploadLogo"
            />
          </div>
        </div>

        <Button type="submit" :disabled="saving">
          <Save class="h-4 w-4" />
          {{ saving ? 'Menyimpan...' : 'Simpan Pengaturan' }}
        </Button>
      </form>
    </Card>

    <Card class="p-6 lg:col-span-5">
      <h2 class="mb-4 text-base font-bold">Pratinjau Kop Struk</h2>
      <div class="mx-auto w-[280px] rounded-lg border border-dashed border-border bg-white p-4 font-mono text-xs text-slate-900">
        <div class="text-center">
          <img
            v-if="logoUrl && auth.isPremium"
            :src="resolveBackendUrl(logoUrl)"
            class="mx-auto mb-2 h-12 w-12 object-contain"
          />
          <p class="text-sm font-bold uppercase">{{ tenantName || 'NAMA TOKO' }}</p>
          <p class="text-[11px] text-slate-600">{{ address || 'Alamat Toko' }}</p>
          <p v-if="phone" class="text-[11px] text-slate-600">Telp: {{ phone }}</p>
        </div>
        <div class="my-3 border-t border-dashed border-slate-400" />
        <p class="text-center text-slate-400">[Daftar Belanja Pelanggan]</p>
        <div class="my-3 border-t border-dashed border-slate-400" />
        <p class="text-center italic text-slate-600">
          {{ receiptFooter || 'Terima kasih sudah berbelanja!' }}
        </p>
      </div>
    </Card>
  </div>
</template>
