<script setup lang="ts">
import BrandLogo from '@/components/BrandLogo.vue'
import { LANDING_PAGE_URL } from '@/lib/api'
</script>

<template>
  <div class="flex min-h-screen items-center justify-center bg-slate-50 p-6">
    <div class="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm space-y-5">
      <div class="flex items-center gap-2.5">
        <BrandLogo class="h-9 w-9" />
        <span class="font-display text-lg font-bold text-slate-900">KiosHub</span>
      </div>

      <div class="space-y-2">
        <h1 class="font-display text-2xl font-bold tracking-tight text-slate-900">
          Pendaftaran Toko Dilakukan via Halaman Paket KiosHub
        </h1>
        <p class="text-sm leading-relaxed text-slate-600">
          Aplikasi WebKasir hanya dapat diakses setelah Anda memilih paket <strong>Biasa</strong>{' '}
          atau <strong>Premium</strong> serta mengaktifkan <strong>Uji Coba Gratis 14 Hari</strong>{' '}
          atau menyelesaikan pembayaran di halaman utama KiosHub.
        </p>
      </div>

      <div class="flex flex-wrap items-center gap-3 pt-2">
        <a
          :href="`${LANDING_PAGE_URL}/#harga`"
              target="_blank"
              rel="noopener noreferrer"
          class="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700"
        >
          Pilih Paket &amp; Daftar Sekarang &rarr;
        </a>
        <router-link
          to="/login"
          class="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Sudah Punya Akun Aktif? Masuk
        </router-link>
      </div>
    </div>
  </div>
</template>
