<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Eye, EyeOff, Plus, Trash2, UserCheck, UserX } from 'lucide-vue-next'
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
import { useAuthStore } from '@/stores/auth'
import type { RoleOptionItem, SeatQuota, UserListItem } from '@/types/api'

const auth = useAuthStore()
const router = useRouter()

const users = ref<UserListItem[]>([])
const availableRoles = ref<RoleOptionItem[]>([])
const quota = ref<SeatQuota | null>(null)
const loading = ref(true)
const errorMsg = ref('')

const modalOpen = ref(false)
const limitModalOpen = ref(false)
const fullName = ref('')
const username = ref('')
const email = ref('')
const password = ref('')
const showPassword = ref(false)
const phone = ref('')
const roleCode = ref<'kasir' | 'owner' | 'admin_gudang'>('kasir')
const saving = ref(false)

const roleOptions = computed(() => {
  // Strictly omit admin_gudang when not on Premium
  if (availableRoles.value.length > 0) {
    return availableRoles.value.filter((r) => auth.isPremium || r.code !== 'admin_gudang')
  }
  const base: Array<{ code: 'kasir' | 'owner' | 'admin_gudang'; role_name: string }> = [
    { code: 'kasir', role_name: 'Kasir' },
    { code: 'owner', role_name: 'Pemilik Toko' },
  ]
  if (auth.isPremium) {
    base.push({ code: 'admin_gudang', role_name: 'Admin Gudang' })
  }
  return base
})

const isTrial = computed(() => auth.me?.subscription_status === 'trialing')

const usagePercent = computed(() => {
  if (!quota.value || quota.value.effective_max_users === 0) return 0
  return Math.min(100, Math.round((quota.value.active_users / quota.value.effective_max_users) * 100))
})

async function loadUsers() {
  loading.value = true
  try {
    const [usersRes, rolesRes] = await Promise.all([
      api.get<{ items: UserListItem[]; quota: SeatQuota }>('/users'),
      api.get<RoleOptionItem[]>('/roles'),
    ])
    users.value = usersRes.data.items
    quota.value = usersRes.data.quota
    availableRoles.value = rolesRes.data
  } finally {
    loading.value = false
  }
}

onMounted(loadUsers)

function openAddUser() {
  if (quota.value && quota.value.active_users >= quota.value.effective_max_users) {
    limitModalOpen.value = true
    return
  }
  errorMsg.value = ''
  fullName.value = ''
  username.value = ''
  email.value = ''
  password.value = ''
  phone.value = ''
  roleCode.value = 'kasir'
  modalOpen.value = true
}

async function submitAddUser() {
  errorMsg.value = ''
  saving.value = true
  try {
    await api.post('/users', {
      full_name: fullName.value,
      username: username.value,
      email: email.value,
      password: password.value,
      phone: phone.value || null,
      role_code: roleCode.value,
    })
    modalOpen.value = false
    await loadUsers()
  } catch (err) {
    const parsed = extractApiError(err, 'Gagal menambah user.')
    if (parsed.code === 'USER_LIMIT_REACHED') {
      modalOpen.value = false
      limitModalOpen.value = true
    } else {
      errorMsg.value = parsed.message
    }
  } finally {
    saving.value = false
  }
}

async function toggleActive(u: UserListItem) {
  errorMsg.value = ''
  try {
    await api.patch(`/users/${u.id}`, { is_active: !u.is_active })
    await loadUsers()
  } catch (err) {
    const parsed = extractApiError(err, 'Gagal mengubah status user.')
    if (parsed.code === 'USER_LIMIT_REACHED') {
      limitModalOpen.value = true
    } else {
      errorMsg.value = parsed.message
    }
  }
}

async function removeUser(u: UserListItem) {
  if (!confirm(`Hapus akun ${u.full_name}?`)) return
  errorMsg.value = ''
  try {
    await api.delete(`/users/${u.id}`)
    await loadUsers()
  } catch (err) {
    errorMsg.value = extractApiError(err, 'Gagal menghapus user.').message
  }
}
</script>

<template>
  <div class="space-y-4">
    <Alert v-if="isTrial" variant="warning">
      Mode <strong>Free Trial</strong> dibatasi maksimal
      <strong>{{ quota?.effective_max_users ?? 3 }} user aktif</strong> (termasuk Pemilik Toko).
      <router-link to="/subscription" class="font-semibold underline ml-1">
        Beli Paket Reguler atau Premium &rarr;
      </router-link>
    </Alert>
    <Card v-if="quota" class="p-5">
      <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div class="space-y-1">
          <div class="flex items-center gap-2">
            <h2 class="text-base font-bold">Kuota Slot User Aktif</h2>
            <Badge variant="success">{{ isTrial ? 'Free Trial' : quota.plan_name }}</Badge>
          </div>
          <p class="text-sm text-muted-foreground tabular-nums">
            Terpakai <strong class="text-foreground">{{ quota.active_users }}</strong> dari
            <strong class="text-foreground">{{ quota.effective_max_users }}</strong> slot
            <template v-if="isTrial">(Batas Free Trial: {{ quota.base_max_users }} user)</template>
            <template v-else>(Paket Dasar: {{ quota.base_max_users }} + Add-On: {{ quota.addon_users }})</template>
          </p>
        </div>
        <div class="flex items-center gap-2">
          <Button variant="outline" @click="router.push('/subscription')">Tambah Add-On User</Button>
          <Button @click="openAddUser">
            <Plus class="h-4 w-4" />
            Tambah Kasir / Staff
          </Button>
        </div>
      </div>

      <div class="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
        <div class="h-full rounded-full bg-primary transition-all" :style="{ width: `${usagePercent}%` }" />
      </div>
    </Card>

    <Alert v-if="errorMsg" variant="destructive">{{ errorMsg }}</Alert>

    <Card class="overflow-hidden">
      <div v-if="loading" class="py-8 text-center text-sm text-muted-foreground">Memuat daftar user...</div>
      <Table v-else>
        <thead>
          <tr class="border-b border-border bg-slate-50 text-left text-xs font-semibold text-muted-foreground">
            <th class="px-4 py-3">Nama</th>
            <th class="px-4 py-3">Username &amp; Email</th>
            <th class="px-4 py-3">Role</th>
            <th class="px-4 py-3">Status</th>
            <th class="px-4 py-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          <tr v-for="u in users" :key="u.id" class="hover:bg-slate-50/70">
            <td class="px-4 py-3 font-medium">{{ u.full_name }}</td>
            <td class="px-4 py-3 text-xs text-muted-foreground">
              <p class="font-medium text-foreground">{{ u.username }}</p>
              <p>{{ u.email }}</p>
            </td>
            <td class="px-4 py-3">
              <Badge variant="outline">{{ u.role_name }}</Badge>
            </td>
            <td class="px-4 py-3">
              <Badge :variant="u.is_active ? 'success' : 'secondary'">
                {{ u.is_active ? 'Aktif' : 'Nonaktif' }}
              </Badge>
            </td>
            <td class="px-4 py-3 text-right">
              <div v-if="u.id !== auth.me?.user.id" class="inline-flex items-center gap-1">
                <Button size="sm" variant="outline" @click="toggleActive(u)">
                  <UserX v-if="u.is_active" class="h-3.5 w-3.5" />
                  <UserCheck v-else class="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="ghost" class="text-destructive" @click="removeUser(u)">
                  <Trash2 class="h-3.5 w-3.5" />
                </Button>
              </div>
              <span v-else class="text-xs text-muted-foreground">Akun Anda</span>
            </td>
          </tr>
        </tbody>
      </Table>
    </Card>

    <Dialog
      :open="modalOpen"
      @update:open="(v) => (modalOpen = v)"
      title="Tambah User Baru"
      description="Buat akun untuk kasir atau staf toko."
    >
      <form class="space-y-3" @submit.prevent="submitAddUser">
        <div class="space-y-1.5">
          <Label>Nama Lengkap</Label>
          <Input v-model="fullName" placeholder="Siti Aminah" required />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <Label>Username</Label>
            <Input v-model="username" placeholder="kasir1" required />
          </div>
          <div class="space-y-1.5">
            <Label>Role</Label>
            <Select v-model="roleCode">
              <option v-for="r in roleOptions" :key="r.code" :value="r.code">
                {{ r.role_name }}
              </option>
            </Select>
          </div>
        </div>
        <div class="space-y-1.5">
          <Label>Email</Label>
          <Input type="email" v-model="email" placeholder="siti@toko.id" required />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <Label>No. HP</Label>
            <Input v-model="phone" placeholder="0812..." />
          </div>
          <div class="space-y-1.5">
            <Label>Password</Label>
            <div class="relative">
              <Input
                :type="showPassword ? 'text' : 'password'"
                v-model="password"
                class="pr-10"
                placeholder="Min 6 karakter"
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
        </div>

        <Alert v-if="errorMsg" variant="destructive">{{ errorMsg }}</Alert>

        <Button type="submit" class="w-full" :disabled="saving">
          {{ saving ? 'Menyimpan...' : 'Buat Akun User' }}
        </Button>
      </form>
    </Dialog>

    <Dialog
      :open="limitModalOpen"
      @update:open="(v) => (limitModalOpen = v)"
      title="Kuota User Penuh"
      description="Jumlah user aktif sudah mencapai batas maksimal paket Anda."
    >
      <div class="space-y-4">
        <Alert v-if="isTrial" variant="warning">
          Saat ini Anda menggunakan {{ quota?.active_users }} dari {{ quota?.effective_max_users }} slot user aktif pada mode Free Trial.
          Untuk menambah lebih banyak user, silakan beli <strong>Paket Reguler</strong> atau <strong>Paket Premium</strong>.
        </Alert>
        <Alert v-else variant="warning">
          Saat ini Anda menggunakan {{ quota?.active_users }} dari {{ quota?.effective_max_users }} slot user aktif.
          Untuk menambah kasir baru, silakan beli <strong>Add-On User (+1 atau +5 user)</strong> atau upgrade ke Paket Premium.
        </Alert>
        <div class="flex justify-end gap-2">
          <Button variant="outline" @click="limitModalOpen = false">Tutup</Button>
          <Button @click="router.push('/subscription')">{{ isTrial ? 'Lihat Paket Langganan' : 'Beli Add-On User' }}</Button>
        </div>
      </div>
    </Dialog>
  </div>
</template>
