# Kasirin WebKasir Frontend (`Kasirin_FE`)

Aplikasi web kasir (POS) & manajemen inventaris UMKM untuk platform **Kasirin**, dibangun dengan **Vue 3**, **TypeScript**, **Vite**, **Pinia**, **Tailwind CSS v4**, **Reka UI**, serta dukungan **PWA (Offline-Resilient POS)**.

Repository: `https://github.com/SonicRCraft/Kasirin_FE.git`

---

## Tech Stack

- **Core**: Vue 3 (`<script setup>`), TypeScript, Vite
- **State & Routing**: Pinia, Vue Router 4
- **UI & Styling**: Tailwind CSS v4, Reka UI (`shadcn-vue` components), Lucide Vue Next
- **HTTP Client**: Axios (dengan JWT interceptor & auto refresh token)
- **Offline & PWA**: Service Worker (`public/sw.js`), Web App Manifest (`public/manifest.webmanifest`), dan IndexedDB (`src/lib/offlineDb.ts`)

---

## Cara Kerja & Arsitektur

1. **Koneksi ke Backend API (`src/lib/api.ts`)**:
   - Seluruh request API diarahkan ke `VITE_API_BASE_URL` (default `http://127.0.0.1:8000`) dengan prefix `/api/v1`.
   - Token akses JWT dikirim melalui header `Authorization: Bearer <token>`, dan jika kedaluwarsa akan di-refresh otomatis lewat endpoint refresh token.
2. **State Management & Route Guard**:
   - **Pinia Stores (`src/stores/`)**:
     - `auth.ts` — Mengelola sesi login, profil user/tenant, role, dan daftar *permission*.
     - `cart.ts` — Mengelola keranjang belanja kasir, kuantitas, diskon, dan kalkulasi pembayaran.
     - `offline.ts` — Mengelola antrean transaksi offline saat koneksi terputus serta proses sinkronisasi ke server.
   - **Router Guard (`src/router/index.ts`)**: Sebelum masuk halaman, aplikasi memverifikasi sesi (`auth.fetchMe()`), status login (`requiresAuth` / `guestOnly`), role khusus (`ownerOnly`), serta *permission* per fitur (jika kasir tidak punya akses dashboard, otomatis diarahkan ke `/pos`).
3. **Mode PWA & Kasir Offline (`Offline-Resilient POS`)**:
   - Saat internet/server terputus, transaksi POS dapat tetap disimpan ke **IndexedDB** lokal (`offlineDb.ts`) dan dipantau melalui `OfflineQueueModal.vue`.
   - Saat koneksi kembali online, antrean transaksi dikirim ke endpoint batch sync backend (`client_tx_id`) secara idempoten agar tidak terjadi duplikasi.
   - Service Worker (`public/sw.js`) didaftarkan otomatis saat aplikasi berjalan dalam mode **production** (`import.meta.env.PROD` di `src/main.ts`).
4. **Cetak Struk**:
   - Mendukung tampilan struk termal (`ThermalReceipt.vue`) dan modal struk / unduh struk PDF (`ReceiptModal.vue`).

### Daftar Halaman & Route Utama

| Path | View | Hak Akses / Permission | Keterangan |
| :--- | :--- | :--- | :--- |
| `/login` | `LoginView.vue` | Guest | Masuk ke WebKasir |
| `/register` | `RegisterView.vue` | Guest | Pendaftaran toko (tenant) baru |
| `/dashboard` | `DashboardView.vue` | `dashboard.view` | Ringkasan penjualan & statistik toko |
| `/pos` | `PosView.vue` | `pos.create` | Layar kasir (POS) online & offline |
| `/transactions` | `TransactionsView.vue` | `pos.view` | Riwayat transaksi & cetak struk |
| `/products` | `ProductsView.vue` | `product.view` | Manajemen produk & kategori |
| `/inventory/eoq-rop` | `InventoryEoqView.vue` | `inventory.manage` | Analisis EOQ & Reorder Point (ROP) |
| `/inventory/stock` | `StockMovementsView.vue` | `inventory.manage` | Kartu stok & stock opname |
| `/inventory/procurement` | `SuppliersPoView.vue` | `inventory.manage` | Manajemen supplier & Purchase Order |
| `/users` | `UsersView.vue` | `user.manage` | Manajemen staff/user & kuota |
| `/audit-logs` | `AuditLogView.vue` | `owner` / `superadmin` | Audit log aktivitas toko |
| `/subscription` | `SubscriptionView.vue` | `billing.manage` | Paket langganan & add-on user |
| `/settings` | `SettingsView.vue` | `tenant.manage` | Profil toko & pengaturan struk |

### Struktur Folder

```text
web-kasir/
├── public/                  # icon.svg, manifest.webmanifest, sw.js (PWA)
├── src/
│   ├── components/          # Komponen POS, struk, modal antrean offline, UI kit
│   ├── layouts/             # AppLayout.vue (sidebar, navigasi, status offline)
│   ├── lib/                 # api.ts (Axios), offlineDb.ts (IndexedDB), utils.ts
│   ├── router/              # Konfigurasi route & RBAC guard
│   ├── stores/              # Pinia stores (auth, cart, offline)
│   ├── types/               # Definisi TypeScript API
│   ├── views/               # Halaman aplikasi
│   ├── App.vue
│   └── main.ts
├── vite.config.ts
├── package.json
└── .env.example
```

---

## Prasyarat

- **Node.js** versi 20 atau lebih baru (disertai **npm**)
- **Backend API (`Kasirin_BE`)** sudah berjalan (default di `http://127.0.0.1:8000`)

---

## Instalasi

### 1. Clone Repository
```bash
git clone https://github.com/SonicRCraft/Kasirin_FE.git
cd Kasirin_FE
```
*(Jika menggunakan monorepo lokal, cukup masuk ke folder `cd web-kasir`.)*

### 2. Install Dependencies
```bash
npm install
```

### 3. Konfigurasi Environment (`.env`)
Salin `.env.example` menjadi `.env`:

**Windows (PowerShell):**
```powershell
Copy-Item .env.example .env
```

**Linux / macOS:**
```bash
cp .env.example .env
```

Isi variabel di `.env`:

| Variabel | Contoh | Keterangan |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | `http://127.0.0.1:8000` | Base URL backend FastAPI (tanpa `/` di akhir) |

> **Catatan CORS:** Pastikan origin tempat WebKasir berjalan (misalnya `http://localhost:5173`) terdaftar di variabel `CORS_ORIGINS` pada `.env` backend.

---

## Cara Menjalankan (Run)

### Mode Development
```bash
npm run dev
```
Aplikasi berjalan di `http://localhost:5173`.

### Build Production
```bash
npm run build
```
Perintah ini menjalankan pengecekan tipe TypeScript (`vue-tsc -b`) lalu membundel aset production ke folder `dist/`.

### Preview Production & Uji PWA
Untuk menguji fitur PWA (*Service Worker* & cache offline), jalankan hasil build production dengan:
```bash
npm run build
npm run preview
```
Lalu buka URL preview yang ditampilkan di terminal (umumnya `http://localhost:4173`).
