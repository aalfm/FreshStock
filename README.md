# FreshStock UMKM

Aplikasi web operasional untuk UMKM makanan dan minuman dalam mengelola master produk, pencatatan batch stok masuk, pemantauan tanggal kedaluwarsa, serta transaksi penjualan kasir (POS) berbasis **FEFO (_First Expired, First Out_)**.

Dibangun menggunakan **Next.js (App Router)** dan **PostgreSQL (`pg`)** dengan query SQL terparameterisasi dan transaksi atomik tanpa ORM.

---

## Fitur Utama

- **Autentikasi & Otorisasi Berbasis Peran (`admin` & `kasir`)**
  - Password di-hash menggunakan `crypto.scryptSync` + salt acak 16-byte dan verifikasi `timingSafeEqual`.
  - Sesi login disimpan melalui cookie `httpOnly` (`freshstock_session`) bertanda tangan HMAC-SHA256 (masa aktif 12 jam).
  - Pemilik/Admin (`admin`) mengelola master data, inventori, stok masuk, pembatalan transaksi, dan laporan. Kasir (`kasir`) berfokus pada POS dan riwayat transaksi miliknya.
- **Manajemen Master Data & Pengguna (`Produk`, `Kategori`, `Pelanggan`, `Pengguna`)**
  - CRUD kategori, produk (harga jual, satuan, batas stok minimum, status aktif/nonaktif), dan pelanggan tetap.
  - Manajemen akun `admin` dan `kasir` (`/pengguna`): tambah pengguna, ubah peran, reset password, dan aktif/nonaktifkan akun (sesi akun nonaktif otomatis ditolak).
  - Produk yang sudah memiliki batch stok atau riwayat transaksi dilindungi dari penghapusan dan dapat dinonaktifkan (`is_active = false`).
- **Inventori Berbasis Batch, Pemusnahan, Opname & Riwayat Stok**
  - Setiap penerimaan stok dicatat sebagai batch baru dengan `jumlah_masuk`, `stok_tersisa`, `tanggal_masuk`, dan `tanggal_kedaluwarsa` tanpa menimpa batch sebelumnya.
  - Klasifikasi status batch otomatis: **Aman**, **Segera Kedaluwarsa** (dalam `EXPIRY_WARNING_DAYS`, default 7 hari), dan **Kedaluwarsa**.
  - Mendukung pemusnahan batch kedaluwarsa/rusak (`write_off`), penyesuaian stok opname (`adjust`), serta audit log lengkap pada `/riwayat-stok`.
  - Ekspor data inventori batch, riwayat stok, dan laporan penjualan ke file **CSV**.
- **Penjualan Kasir (POS) dengan Alokasi FEFO Atomik**
  - Sistem otomatis mengunci baris batch layak jual (`stok_tersisa > 0` dan `tanggal_kedaluwarsa >= CURRENT_DATE`) menggunakan `FOR UPDATE`, mengurutkan berdasarkan `tanggal_kedaluwarsa ASC, tanggal_masuk ASC, id_batch ASC`, serta mengalokasikan lintas batch jika satu batch tidak mencukupi.
  - Batch yang sudah kedaluwarsa diblokir dari penjualan.
  - Mendukung filter kategori cepat, tambah pelanggan baru langsung dari POS, metode pembayaran `Tunai`, `QRIS`, `Transfer`, `Kartu`, perhitungan uang diterima & kembalian untuk tunai, serta cetak struk transaksi.
- **Riwayat & Pembatalan Transaksi**
  - Menampilkan detail alokasi batch per item beserta `harga_satuan` historis saat transaksi terjadi.
  - Admin dapat membatalkan transaksi berstatus `berhasil` secara atomik dan mengembalikan stok ke batch asal.
- **Dashboard & Laporan Penjualan**
  - Ringkasan produk aktif, total stok layak jual, produk stok menipis, peringatan batch mendekati/sudah kedaluwarsa, tren penjualan 7 hari terakhir, dan produk terlaris.
  - Laporan penjualan dapat difilter berdasarkan rentang tanggal.

---

## Teknologi yang Digunakan

- **Framework**: Next.js `16.4.6` (App Router + Turbopack)
- **UI**: React `19.3.0`, Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`), `lucide-react`
- **Database**: PostgreSQL dengan driver `pg` (`^8.23.1`, tanpa ORM)
- **Linting**: ESLint `^9` & `eslint-config-next`

---

## Struktur Proyek

```text
FreshStock/
├── db/
│   ├── schema.sql              # Skema 8 tabel PostgreSQL, constraint, dan indeks FEFO
│   ├── seed.sql                # Data dummy awal (akun demo, kategori, produk, batch, transaksi, riwayat stok)
│   └── explain_analyze.sql     # Query pengujian performa (EXPLAIN ANALYZE, BUFFERS)
├── public/                     # Aset statis
├── src/
│   ├── app/
│   │   ├── api/                # Route Handlers (auth, dashboard, kategori, produk, batch-stok, riwayat-stok, pengguna, pelanggan, transaksi, laporan)
│   │   ├── inventori/          # Halaman pemantauan batch stok, opname, pemusnahan & ekspor CSV
│   │   ├── kategori/           # Halaman kelola kategori
│   │   ├── laporan/            # Halaman laporan penjualan & ekspor CSV
│   │   ├── login/              # Halaman login
│   │   ├── pelanggan/          # Halaman kelola pelanggan
│   │   ├── pengguna/           # Halaman manajemen pengguna admin & kasir
│   │   ├── pos/                # Halaman kasir / POS FEFO & cetak struk
│   │   ├── produk/             # Halaman kelola produk & detail batch
│   │   ├── riwayat-stok/       # Halaman audit log pergerakan stok per batch
│   │   ├── stok-masuk/         # Halaman pencatatan stok masuk
│   │   ├── transaksi/          # Halaman riwayat, detail, cetak struk & pembatalan transaksi
│   │   ├── globals.css         # Konfigurasi Tailwind CSS, tema warna & aturan @media print
│   │   ├── layout.js           # Root layout & ToastProvider
│   │   └── page.js             # Halaman Dashboard (admin)
│   ├── components/             # Komponen UI client & shared (AppShell, Modal, Pagination, ConfirmDialog, dll.)
│   └── lib/
│       ├── auth.js             # Sesi & otorisasi API (cek status aktif di DB)
│       ├── authCrypto.js       # Hashing password (scrypt) & token HMAC-SHA256
│       ├── csv.js              # Utilitas ekspor CSV UTF-8
│       ├── db.js               # Pool koneksi PostgreSQL, withTransaction, parsePagination & mapPgError
│       ├── fefo.js             # Wrapper transaksi penjualan FEFO, pembatalan & penyesuaian batch
│       ├── fefoCore.js         # Logika inti FEFO & audit log pergerakan stok
│       ├── format.js           # Formatter Rupiah, tanggal lokal, nomor transaksi, status batch
│       └── pageAuth.js         # Proteksi akses halaman Server Component (requirePageAuth)
├── tests/
│   └── core.test.mjs           # Unit test helper format, authCrypto, csv, dan logika FEFO
├── eslint.config.mjs
├── jsconfig.json
├── next.config.mjs
└── package.json
```

---

## Prasyarat

- **Node.js** (disarankan v20+ / v22+)
- **npm**
- **PostgreSQL** (lokal atau terkelola)

---

## Instalasi & Menjalankan Secara Lokal

### 1. Pasang Dependensi

```bash
npm install
```

### 2. Konfigurasi Environment Variable

Buat file `.env.local` (atau `.env`) pada root proyek:

```env
DATABASE_URL=postgresql://postgres:password@localhost:5432/freshstock_umkm
AUTH_SECRET=ganti-dengan-secret-acak-yang-panjang-dan-aman
EXPIRY_WARNING_DAYS=7
```

Keterangan variabel:
- `DATABASE_URL` (**wajib**): string koneksi PostgreSQL untuk `pg.Pool`.
- `AUTH_SECRET` (sangat disarankan di produksi): kunci HMAC-SHA256 untuk penandatanganan token sesi. Jika tidak disetel, aplikasi memakai fallback secret bawaan untuk pengembangan lokal.
- `EXPIRY_WARNING_DAYS` (opsional, default `7`): batas hari peringatan batch yang mendekati kedaluwarsa.

### 3. Inisialisasi Database PostgreSQL

Buat database terlebih dahulu (misalnya `freshstock_umkm`), lalu jalankan skema dan data awal:

```bash
psql -U postgres -d freshstock_umkm -f db/schema.sql
psql -U postgres -d freshstock_umkm -f db/seed.sql
```

*(Opsional)* Untuk menguji rencana eksekusi dan indeks query:

```bash
psql -U postgres -d freshstock_umkm -f db/explain_analyze.sql
```

### 4. Jalankan Server Pengembangan

```bash
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser.

---

## Skrip NPM

| Perintah | Deskripsi |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan Next.js |
| `npm run build` | Membangun aplikasi untuk produksi |
| `npm run start` | Menjalankan hasil build produksi |
| `npm run lint` | Menjalankan ESLint pada seluruh proyek |
| `npm test` | Menjalankan unit test inti menggunakan `node --test` |

---

## Akun Demo Pengujian (`db/seed.sql`)

| Peran | Username | Password | Hak Akses Utama |
| --- | --- | --- | --- |
| Pemilik / Admin (`admin`) | `admin` | `admin123` | Dashboard, Produk, Kategori, Inventori Batch, Stok Masuk, Pelanggan, Riwayat Transaksi (+ Batal), Laporan |
| Kasir (`kasir`) | `kasir` | `kasir123` | Penjualan / POS (`/pos`), Riwayat Transaksi miliknya (`/transaksi`) |

---

## Skema Database (`db/schema.sql`)

| Tabel | Fungsi |
| --- | --- |
| `pengguna` | Akun pengguna (`admin`, `kasir`) dengan hash password |
| `kategori` | Pengelompokan produk (`nama_kategori` unik) |
| `produk` | Master produk, `harga_jual`, `satuan`, `stok_minimum`, dan `is_active` |
| `pelanggan` | Data pelanggan tetap (`nama_pelanggan`, `no_hp`, `alamat`) |
| `batch_stok` | Batch stok masuk per produk (`jumlah_masuk`, `stok_tersisa`, `tanggal_masuk`, `tanggal_kedaluwarsa`) |
| `transaksi` | Header penjualan (`total_harga`, `metode_pembayaran`, `status`: `berhasil` / `dibatalkan`) |
| `detail_transaksi` | Alokasi per batch per transaksi (`jumlah`, `harga_satuan`, `subtotal`) |
| `riwayat_stok` | Audit log pergerakan stok (`stok_masuk`, `penjualan`, `pembatalan`, `pemusnahan`, `penyesuaian`) |

---

## Daftar Endpoint API

| Method & Endpoint | Akses | Fungsi |
| --- | --- | --- |
| `POST /api/auth/login` | Publik | Autentikasi dan set cookie sesi |
| `POST /api/auth/logout` | Publik | Menghapus cookie sesi |
| `GET /api/auth/me` | Login | Mengambil informasi sesi pengguna aktif |
| `GET /api/dashboard` | `admin` | Metrik ringkasan, peringatan batch & stok, tren 7 hari, produk terlaris |
| `GET /api/kategori` | `admin`, `kasir` | Daftar kategori beserta jumlah produk |
| `POST /api/kategori` | `admin` | Tambah kategori baru |
| `PATCH /api/kategori/[id]` | `admin` | Ubah data kategori |
| `DELETE /api/kategori/[id]` | `admin` | Hapus kategori (ditolak jika masih memiliki produk) |
| `GET /api/produk` | `admin`, `kasir` | Daftar produk beserta agregasi stok layak jual & kedaluwarsa |
| `POST /api/produk` | `admin` | Tambah produk baru |
| `GET /api/produk/[id]` | `admin`, `kasir` | Detail produk dan daftar batch terurut FEFO |
| `PATCH /api/produk/[id]` | `admin` | Ubah data produk atau toggle `is_active` |
| `DELETE /api/produk/[id]` | `admin` | Hapus produk (ditolak jika sudah memiliki batch/transaksi) |
| `GET /api/batch-stok` | `admin` | Daftar batch stok dengan filter, paginasi & ringkasan status |
| `POST /api/batch-stok` | `admin` | Mencatat batch stok masuk baru (+ audit log `riwayat_stok`) |
| `PATCH /api/batch-stok/[id]` | `admin` | Pemusnahan (`write_off`) atau penyesuaian opname (`adjust`) batch stok |
| `GET /api/riwayat-stok` | `admin` | Audit log pergerakan stok per batch dengan filter & paginasi |
| `GET /api/pengguna` | `admin` | Daftar akun pengguna sistem |
| `POST /api/pengguna` | `admin` | Menambah akun `admin` atau `kasir` baru |
| `PATCH /api/pengguna/[id]` | `admin` | Mengubah nama, peran, status aktif, atau reset password pengguna |
| `GET /api/pelanggan` | `admin`, `kasir` | Daftar pelanggan beserta jumlah transaksi |
| `POST /api/pelanggan` | `admin`, `kasir` | Tambah pelanggan baru |
| `PATCH /api/pelanggan/[id]` | `admin` | Ubah data pelanggan |
| `DELETE /api/pelanggan/[id]` | `admin` | Hapus pelanggan (ditolak jika sudah memiliki transaksi) |
| `GET /api/transaksi` | `admin`, `kasir` | Riwayat transaksi (`kasir` hanya melihat transaksinya sendiri) |
| `POST /api/transaksi` | `kasir` | Membuat transaksi penjualan atomik dengan alokasi FEFO |
| `GET /api/transaksi/[id]` | `admin`, `kasir` | Detail transaksi beserta rincian batch FEFO |
| `PATCH /api/transaksi/[id]` | `admin` | Membatalkan transaksi (`{ "action": "cancel" }`) & mengembalikan stok |
| `GET /api/laporan` | `admin` | Laporan pendapatan, penjualan harian, dan produk terlaris per rentang tanggal |
