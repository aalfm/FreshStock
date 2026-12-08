<div align="center">

<img src="public/freshstock-icon.svg" alt="Logo FreshStock" width="120" />

# FreshStock UMKM 🥬📦

**Fresh Inventory. Accurate FEFO. Transparent POS.**
Platform Manajemen Inventori Batch Kedaluwarsa (FEFO) & Kasir (POS) Terintegrasi Katalog Publik untuk UMKM

![Next.js](https://img.shields.io/badge/Next.js-16.4-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19.3-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.3-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-pg-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![Auth](https://img.shields.io/badge/Session-HMAC_SHA256-087F5B?style=for-the-badge&logo=jsonwebtokens&logoColor=white)

</div>

FreshStock adalah aplikasi web operasional untuk **UMKM makanan dan minuman** yang dibangun dengan **Next.js (App Router)** dan **PostgreSQL** (`pg`, raw SQL terparameter tanpa ORM). Platform ini menghubungkan etalase katalog publik dengan sistem manajemen stok berbasis **batch & tanggal kedaluwarsa (FEFO — *First Expired, First Out*)**, kasir POS multi-kasir dengan **Manajemen Shift & Blind Cash Reconciliation**, serta audit log pergerakan stok dan transaksi.

---

## 📑 Daftar Isi

- [✨ Core Features & Technical Implementation](#-core-features--technical-implementation)
- [🛠️ Tech Stack](#️-tech-stack)
- [📐 System Architecture](#-system-architecture)
- [🗄️ Database Schema](#️-database-schema)
- [📂 Struktur Direktori](#-struktur-direktori)
- [🌐 REST API Endpoints](#-rest-api-endpoints)
- [🚀 Panduan Instalasi Lokal](#-panduan-instalasi-lokal)
- [🧪 Testing & Deployment](#-testing--deployment)

---

## ✨ Core Features & Technical Implementation

### 1. 🌐 Etalase Publik Terpadu & Detail Produk

- **Beranda Terpadu (`/`)**: Menggabungkan Hero Section (`FreshStockMascot`), daftar **Kategori Produk** (paginasi 7 item per halaman, klik kategori langsung memfilter katalog), **Katalog Produk** interaktif (pencarian nama, filter kategori, ketersediaan `tersedia`/`terbatas`/`habis`, rentang harga, pengurutan, serta paginasi 7 produk per halaman), dan bagian **Tentang Kami & Komitmen FreshStock** beserta metrik ringkasan publik (`total_produk`, `produk_siap_beli`, `total_kategori`).
- **Top Bar Minimalis (`PublicShell`)**: Menampilkan identitas FreshStock dan tombol masuk sesuai peran (`Login` untuk tamu, `Masuk Kasir` untuk kasir, atau `Dashboard Admin` untuk admin). Rute `/katalog` dan `/tentang-kami` diarahkan otomatis ke `/#katalog` dan `/#tentang-kami`.
- **Detail Produk Publik (`/produk/[id]`)**: Menampilkan foto produk, harga jual sinkron dengan POS, status ketersediaan nyata dari batch layak jual (tanpa mengekspos ID batch atau harga pokok), serta produk terkait.

### 2. 🔐 Autentikasi & Otorisasi Berbasis Peran (RBAC)

- **Keamanan Kredensial & Sesi**: Password di-hash menggunakan `crypto.scryptSync` + salt acak 16-byte dan verifikasi `timingSafeEqual` (`src/lib/authCrypto.js`). Sesi disimpan pada HTTP-only cookie `freshstock_session` bertanda tangan **HMAC-SHA256** (masa aktif 12 jam).
- **Guard Bertingkat**: `src/proxy.js` menjaga rute terproteksi (`/dashboard`, `/pos`, `/produk`, `/kategori`, `/inventori`, `/stok-masuk`, `/riwayat-stok`, `/pelanggan`, `/pengguna`, `/transaksi`, `/shift`, `/laporan`), sementara Server Component (`requirePageAuth`) dan API guards (`requireAuth`) memverifikasi status aktif pengguna langsung ke PostgreSQL.

### 3. 📦 Inventori Batch FEFO, Stok Masuk & Audit Stok

- **Pencatatan Batch Terpisah (`/stok-masuk`)**: Setiap penerimaan stok mencatat batch baru (`jumlah_masuk`, `stok_tersisa`, `tanggal_masuk`, `tanggal_kedaluwarsa`) tanpa menimpa batch lama, dilengkapi daftar riwayat batch terbaru (paginasi 7 data per halaman).
- **Pemantauan Batch (`/inventori` & `/inventori-batch`)**: Klasifikasi otomatis **Aman**, **Segera Kedaluwarsa** (dalam `EXPIRY_WARNING_DAYS`, default 7 hari), dan **Kedaluwarsa**, serta dukungan pemusnahan (`write_off`), opname penyesuaian (`adjust`), filter rentang tanggal, paginasi 7 data, dan ekspor **CSV UTF-8**.
- **Audit Log Pergerakan Stok (`/riwayat-stok`)**: Mencatat setiap pergerakan (`stok_masuk`, `penjualan`, `pembatalan`, `pemusnahan`, `penyesuaian`) beserta `stok_sebelum`, `stok_sesudah`, aktor, dan referensi transaksi.

### 4. 🛒 POS Multi-Kasir, FEFO Atomik & Draft Keranjang

- **Alokasi FEFO Atomik (`POST /api/transaksi`)**: Mengunci baris batch layak jual (`stok_tersisa > 0` dan `tanggal_kedaluwarsa >= CURRENT_DATE`) menggunakan `FOR UPDATE`, mengurutkan berdasarkan `tanggal_kedaluwarsa ASC, tanggal_masuk ASC, id_batch ASC`, dan mengalokasikan lintas batch secara atomik dalam transaksi SQL. Mendukung *idempotency key* untuk mencegah transaksi ganda akibat double-click/retry.
- **Draft Keranjang Pelanggan (*Hold Cart* — `localStorage`)**: Kasir dapat menahan keranjang ke **Draft** (dengan label catatan pelanggan) tanpa memotong stok database agar antrean berikutnya tetap berjalan lancar, lalu melanjutkannya kembali dengan validasi ulang stok dan harga terkini (`src/lib/posDraftCore.js`).
- **Pembayaran & Struk**: Mendukung `Tunai`, `QRIS`, `Transfer`, dan `Kartu`, tambah pelanggan cepat langsung dari POS, perhitungan kembalian, serta cetak struk transaksi.

### 5. 🕒 Manajemen Shift Kasir & Blind Cash Reconciliation

- **Siklus Shift (`/shift`)**: Kasir membuka shift dengan `opening_cash` sebelum bertransaksi di POS, serta dapat mencatat pergerakan kas manual (`kas_masuk` / `kas_keluar`).
- **Blind Cash Closing**: Selama shift berstatus `buka`, `expected_cash` dan `cash_sales` disembunyikan dari kasir. Saat menutup shift, kasir menginput kas fisik terlebih dahulu (`actual_cash_locked`), barulah sistem menghitung selisih (*variance*) dan mewajibkan alasan jika terdapat selisih (`menunggu_alasan` → `tutup`). Admin dapat memantau seluruh shift, melakukan koreksi rekonsiliasi, dan meninjau log audit (`/api/audit`).
- **Blind Closing Hybrid pada Riwayat Transaksi (`/transaksi`)**: Saat shift kasir sedang aktif, transaksi pada shift berjalan disembunyikan dari daftar umum kasir agar target kas tidak dapat ditebak; kasir tetap dapat mencari **nomor struk persis** (misal `TRX-0012`) untuk cetak ulang struk atau pengajuan *void/refund* berotorisasi Admin.

### 6. 🖼️ Manajemen Master Data, Foto Produk & Laporan

- **Master Produk & Upload Foto (`/produk`, `/kategori`, `/pelanggan`, `/pengguna`)**: CRUD lengkap dengan paginasi 7 data per halaman. Upload foto produk mendukung validasi *magic-byte* (JPEG/PNG/WebP, menolak SVG/file tidak valid) yang disimpan lokal di `storage/uploads/products/` dan disajikan melalui `/api/uploads/products/[filename]`.
- **Dashboard & Laporan (`/dashboard`, `/laporan`)**: Pemisahan peringatan stok habis, stok menipis, dan stok aman beserta shortcut restock, tren penjualan 7 hari, produk terlaris, serta ekspor laporan penjualan CSV.

---

## 🛠️ Tech Stack

Sesuai `package.json`, `next.config.mjs`, `eslint.config.mjs`, dan `jsconfig.json`:

| Kategori | Teknologi | Versi / Keterangan |
| --- | --- | --- |
| Framework | Next.js (App Router) | `16.4.6` (Turbopack) |
| UI Library | React & React DOM | `19.3.0` |
| Styling | Tailwind CSS & `@tailwindcss/turbopack` | `4.3.3` |
| Basis Data | PostgreSQL (`pg`) | `^8.23.1` (raw SQL terparameter, connection pool maks 10) |
| Keamanan & Sesi | Node `crypto` (`scryptSync` + `HMAC-SHA256`) | Hash password + HTTP-only cookie `freshstock_session` |
| Ikon | `lucide-react` | `^1.82.0` |
| Linter & Test | ESLint & `node --test` | ESLint `^9` (`eslint-config-next` `16.4.6`), 13 unit test |
| Path Alias | `jsconfig.json` | `@/*` mengarah ke `./src/*` |

---

## 📐 System Architecture

Aplikasi menggunakan arsitektur **Next.js full-stack**: Server Component dan Route Handler berjalan dalam satu proyek, dengan akses basis data langsung melalui raw SQL terparameter dan transaksi atomik.

```mermaid
flowchart LR
    U["🌐 Browser<br/>(Publik / Kasir / Admin)"] --> P["🛡️ src/proxy.js<br/>Guard sesi & otorisasi rute"]
    P --> S["📄 Server Components<br/>requirePageAuth()"]
    P --> A["⚙️ Route Handlers /api/*<br/>requireAuth()"]
    S --> L["📦 src/lib<br/>db, auth, fefo, shift, posDraftCore, productMediaCore"]
    A --> L
    L --> D[("🐘 PostgreSQL<br/>pool maks 10 + FOR UPDATE")]
    A --> F["🗂️ public/products & storage/uploads<br/>Foto produk lokal"]
```

---

## 🗄️ Database Schema

Skema didefinisikan di `db/schema.sql`, `db/migrate_v2.sql`, serta auto-migrasi aman di `src/lib/ensureSchema.js`, dengan data awal di `db/seed.sql`:

| Aspek | Implementasi |
| --- | --- |
| Query | Raw SQL terparameter melalui `pg` (tanpa ORM, connection pool maks 10) |
| Konsistensi data | Penjualan FEFO (`FOR UPDATE`), pembatalan/void, opname, dan tutup shift dalam transaksi SQL |
| Tabel utama | `pengguna`, `kategori`, `produk`, `pelanggan`, `batch_stok`, `transaksi`, `detail_transaksi`, `riwayat_stok` |
| Tabel shift & audit | `shift_kasir`, `pergerakan_kas_shift`, `audit_aktivitas` |
| Foto produk | Kolom `gambar_url` pada `produk` + fallback kata kunci pada `publicCatalogCore.js` |
| Indeks performa | Termasuk partial index FEFO `idx_batch_produk_fefo` (`WHERE stok_tersisa > 0`) dan indeks shift/audit |

---

## 📂 Struktur Direktori

```text
FreshStock/
├── db/
│   ├── schema.sql                  # Skema DDL PostgreSQL utama
│   ├── migrate_v2.sql              # Migrasi skema shift, audit, dan gambar produk
│   ├── seed.sql                    # Data awal demo (akun, kategori, produk, batch, transaksi)
│   └── explain_analyze.sql         # Pengujian rencana eksekusi query (EXPLAIN ANALYZE)
├── public/
│   └── products/                   # Aset foto produk bawaan (.jpg)
├── storage/                        # Unggahan foto produk runtime (diabaikan di .gitignore)
├── src/
│   ├── proxy.js                    # Guard sesi & otorisasi rute terpusat
│   ├── app/                        # Halaman (/, /login, /dashboard, /pos, /produk, /inventori, /shift, dll.) & 29 API Route Handlers
│   ├── components/                 # Komponen UI per domain (PublicHomeClient, CatalogClient, PosClient, ShiftClient, dll.)
│   └── lib/                        # Helper inti (db, ensureSchema, auth, authCrypto, fefo, fefoCore, shift, shiftCore, posDraftCore, productMediaCore, format, csv)
├── tests/
│   └── core.test.mjs               # 13 unit test inti (format, FEFO, shift, media, posDraftCore, dll.)
├── .env.example                    # Contoh daftar variabel environment
├── eslint.config.mjs               # Konfigurasi ESLint
├── jsconfig.json                   # Alias path @/*
├── next.config.mjs                 # Konfigurasi Next.js
└── package.json                    # Dependensi dan skrip NPM
```

---

## 🌐 REST API Endpoints

Autentikasi memakai sesi cookie HTTP-only `freshstock_session`. Jalur API utama:

| Endpoint | Method | Akses | Deskripsi |
| --- | --- | --- | --- |
| `/api/auth/login` & `/logout` | POST | Publik | Autentikasi kasir/admin & hapus cookie sesi |
| `/api/auth/me` | GET | Login | Mengambil informasi sesi pengguna aktif |
| `/api/public/katalog`, `/kategori`, `/produk/[id]` | GET | Publik | Katalog publik, kategori, dan detail produk aman |
| `/api/dashboard` | GET | `admin` | Metrik stok, peringatan batch, tren 7 hari, produk terlaris |
| `/api/kategori`, `/produk`, `/pelanggan`, `/pengguna` | GET, POST, PATCH, DELETE | `admin` / `kasir` | Manajemen master data & akun pengguna |
| `/api/batch-stok` & `/api/batch-stok/[id]` | GET, POST, PATCH | `admin` | Pencatatan stok masuk, pemusnahan (`write_off`), & opname (`adjust`) |
| `/api/riwayat-stok` | GET | `admin` | Audit log pergerakan stok per batch |
| `/api/transaksi` & `/api/transaksi/[id]` | GET, POST, PATCH | `kasir`, `admin` | Penjualan FEFO atomik, riwayat (blind hybrid), & void/pembatalan |
| `/api/shift`, `/aktif`, `/[id]`, `/[id]/kas`, `/[id]/tutup` | GET, POST, PATCH | `kasir`, `admin` | Buka shift, pergerakan kas, blind close reconciliation, & koreksi admin |
| `/api/audit` | GET | `admin` | Log audit aktivitas sistem & transaksi |
| `/api/upload/produk` & `/api/uploads/products/[filename]` | POST, GET | `admin` / Publik | Upload foto produk (validasi *magic-byte*) & penyajian gambar |
| `/api/laporan` | GET | `admin` | Laporan penjualan harian & produk terlaris per rentang tanggal |

---

## 🚀 Panduan Instalasi Lokal

### Prasyarat

- Node.js (disarankan v20+ / v22+) dan npm
- PostgreSQL yang berjalan lokal atau dapat diakses melalui string koneksi

### 1. Instalasi Dependensi

```bash
npm install
```

### 2. Konfigurasi Variabel Environment

Salin `.env.example` menjadi `.env.local` di direktori root, lalu sesuaikan nilainya:

```bash
cp .env.example .env.local
```

| Variabel | Deskripsi |
| --- | --- |
| `DATABASE_URL` | (**Wajib**) String koneksi PostgreSQL untuk `pg.Pool` |
| `AUTH_SECRET` | Kunci rahasia HMAC-SHA256 untuk penandatanganan token sesi |
| `EXPIRY_WARNING_DAYS` | *(Opsional, default `7`)* Batas hari peringatan batch mendekati kedaluwarsa |

### 3. Inisialisasi Basis Data

1. Buat basis data PostgreSQL baru (misalnya `freshstock_umkm`).
2. Jalankan `db/schema.sql`, `db/migrate_v2.sql`, dan `db/seed.sql`:

```bash
psql -U postgres -d freshstock_umkm -f db/schema.sql
psql -U postgres -d freshstock_umkm -f db/migrate_v2.sql
psql -U postgres -d freshstock_umkm -f db/seed.sql
```

> ⚠️ **Perhatian:** `db/schema.sql` diawali `DROP TABLE IF EXISTS ... CASCADE`, sehingga akan menghapus tabel lama jika dijalankan ulang pada database yang sudah berisi data.

**Akun demo** (`db/seed.sql`):

| Peran | Username | Password |
| --- | --- | --- |
| Admin | `admin` | `admin123` |
| Kasir | `kasir` | `kasir123` |

### 4. Menjalankan Aplikasi

```bash
npm run dev
```

Buka browser di **http://localhost:3000** 🎉

---

## 🧪 Testing & Deployment

| Perintah | Deskripsi |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan Next.js (default `http://localhost:3000`) |
| `npm test` | Menjalankan 13 unit test inti menggunakan `node --test tests/*.test.mjs` |
| `npm run lint` | Analisis statik ESLint (`core-web-vitals`) untuk menjaga konvensi kode |
| `npm run build` | Membangun bundel produksi Next.js |
| `npm run start` | Menjalankan server produksi (setelah `npm run build`) |

---

<div align="center">

© 2026 FreshStock UMKM — Sistem Inventori FEFO & Kasir POS

</div>
