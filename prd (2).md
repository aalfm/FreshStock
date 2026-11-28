# PRODUCT REQUIREMENTS DOCUMENT (PRD)

## FreshStock UMKM

**Versi:** 1.0\
**Tanggal:** 27 November 2026\
**Status:** Draft kebutuhan produk\
**Platform:** Aplikasi web\
**Target pengguna:** UMKM makanan dan minuman skala kecil dengan satu
toko

------------------------------------------------------------------------

## 1. Ringkasan Produk

FreshStock UMKM adalah aplikasi web untuk membantu usaha kecil makanan
dan minuman mengelola produk, persediaan berdasarkan batch, transaksi
penjualan, serta pemantauan tanggal kedaluwarsa secara terintegrasi.

Sistem dirancang agar pemilik usaha dapat mengetahui kondisi persediaan
dan aktivitas penjualan dengan lebih terstruktur. Setiap penerimaan stok
dicatat sebagai batch yang memiliki jumlah, tanggal masuk, dan tanggal
kedaluwarsa. Ketika penjualan dilakukan, sistem memprioritaskan batch
dengan tanggal kedaluwarsa paling dekat menggunakan metode **FEFO (First
Expired, First Out)**, selama batch tersebut belum kedaluwarsa dan masih
memiliki stok.

Dokumen ini menjadi acuan kebutuhan produk, desain basis data,
pengembangan aplikasi, dan pengujian proyek akhir.

## 2. Latar Belakang dan Masalah

UMKM makanan dan minuman perlu mengelola persediaan yang dapat memiliki
tanggal kedaluwarsa berbeda meskipun berasal dari produk yang sama.
Pencatatan manual atau pencatatan stok hanya berdasarkan jumlah total
dapat menyulitkan pemilik usaha untuk mengetahui batch yang harus
diprioritaskan.

Masalah yang ingin ditangani: 1. Data produk dan persediaan belum
terdokumentasi secara terpusat. 2. Jumlah stok sulit dipantau secara
konsisten. 3. Tanggal kedaluwarsa tiap batch berisiko tidak terpantau.
4. Produk kedaluwarsa berisiko tetap tersedia untuk dijual. 5. Transaksi
penjualan dan perubahan stok berisiko dicatat secara terpisah. 6.
Pemilik usaha membutuhkan ringkasan pendapatan dan produk yang banyak
terjual.

## 3. Tujuan Produk

1.  Menyediakan pencatatan produk, kategori, pelanggan, stok masuk, dan
    penjualan dalam satu aplikasi.
2.  Menyediakan pemantauan stok berdasarkan batch dan tanggal
    kedaluwarsa.
3.  Menerapkan FEFO untuk membantu menentukan batch yang digunakan saat
    penjualan.
4.  Memastikan transaksi penjualan memperbarui stok secara konsisten.
5.  Menyediakan ringkasan dan laporan penjualan serta persediaan.
6.  Menerapkan basis data relasional PostgreSQL yang memiliki relasi dan
    constraint sesuai kebutuhan.

## 4. Sasaran dan Pengguna

### 4.1 Target Usaha

-   Jenis usaha: UMKM makanan dan minuman secara umum.
-   Skala: usaha kecil dengan satu toko.
-   Operasional: satu lokasi persediaan dan penjualan.
-   Data pengembangan/pengujian: data dummy atau contoh, bukan data
    pribadi sensitif.

### 4.2 Aktor

  -----------------------------------------------------------------------
  Aktor                   Tanggung jawab          Hak akses utama
  ----------------------- ----------------------- -----------------------
  Pemilik/Admin           Mengelola operasional   Mengelola kategori,
                          dan memantau usaha      produk, pelanggan, stok
                                                  masuk, melihat
                                                  transaksi, laporan, dan
                                                  informasi kedaluwarsa

  Kasir                   Melayani dan mencatat   Melihat produk dan stok
                          penjualan               yang dapat dijual,
                                                  membuat transaksi,
                                                  serta melihat hasil
                                                  transaksi sesuai
                                                  kebijakan akses
  -----------------------------------------------------------------------

Pemilik dapat merangkap sebagai kasir. Pemisahan aktor dimaksudkan untuk
mendefinisikan hak akses aplikasi.

## 5. Ruang Lingkup Produk

### 5.1 Termasuk dalam Ruang Lingkup (In Scope)

-   Autentikasi pengguna.
-   Dashboard ringkasan.
-   CRUD kategori.
-   CRUD produk.
-   Pengelolaan data pelanggan.
-   Pencatatan stok masuk berdasarkan batch.
-   Penyimpanan tanggal masuk dan tanggal kedaluwarsa batch.
-   Pemantauan stok tersedia, stok menipis, dan batch kedaluwarsa.
-   Transaksi penjualan dan detail transaksi.
-   Pengurangan stok berdasarkan FEFO.
-   Riwayat transaksi.
-   Laporan penjualan berdasarkan periode.
-   Ringkasan produk berdasarkan jumlah unit terjual.
-   Validasi input dan pesan keberhasilan/kegagalan operasi.

### 5.2 Di Luar Ruang Lingkup (Out of Scope)

-   Pengelolaan banyak cabang atau banyak gudang.
-   Akuntansi dan pembukuan keuangan lengkap.
-   Penggajian karyawan.
-   Integrasi payment gateway atau pembayaran eksternal.
-   Integrasi marketplace atau layanan pengiriman.
-   Aplikasi mobile native.
-   Prediksi permintaan berbasis machine learning.
-   Pemesanan otomatis kepada pemasok.

Fitur di luar ruang lingkup dapat dipertimbangkan sebagai pengembangan
lanjutan, bukan persyaratan versi awal.

## 6. Alur Bisnis Utama

### 6.1 Pengelolaan Produk

1.  Admin menambahkan kategori jika kategori belum tersedia.
2.  Admin memasukkan data produk, harga jual, satuan, dan batas minimum
    stok.
3.  Sistem memvalidasi data.
4.  Produk disimpan dan dapat digunakan dalam pencatatan stok masuk
    serta transaksi.

### 6.2 Penerimaan Stok

1.  Admin memilih produk yang diterima.
2.  Admin memasukkan jumlah stok, tanggal masuk, dan tanggal
    kedaluwarsa.
3.  Sistem memvalidasi jumlah dan tanggal.
4.  Sistem membuat catatan batch baru.
5.  Stok tersedia produk dihitung dari stok tersisa pada batch yang
    masih layak dijual.

### 6.3 Penjualan

1.  Kasir memilih produk dan jumlah pembelian.
2.  Sistem memeriksa ketersediaan stok yang belum kedaluwarsa.
3.  Sistem memilih batch berdasarkan FEFO.
4.  Jika satu batch tidak mencukupi, sistem dapat mengambil kekurangan
    dari batch berikutnya.
5.  Sistem menghitung subtotal dan total transaksi.
6.  Sistem menyimpan transaksi dan detail penggunaan batch.
7.  Sistem mengurangi stok batch dalam satu transaksi database.
8.  Jika proses penyimpanan gagal, seluruh perubahan dibatalkan.
9.  Sistem menampilkan hasil transaksi.

### 6.4 Pemantauan Kedaluwarsa

1.  Sistem membandingkan tanggal kedaluwarsa batch dengan tanggal saat
    ini.
2.  Sistem mengelompokkan batch menjadi mendekati kedaluwarsa,
    kedaluwarsa, atau belum masuk periode peringatan.
3.  Sistem menampilkan informasi tersebut pada halaman
    inventori/dashboard.
4.  Batch kedaluwarsa tidak boleh digunakan dalam transaksi penjualan.

Periode yang digunakan untuk label "mendekati kedaluwarsa" harus dapat
ditetapkan oleh pemilik proyek/kelompok. Nilai awal yang diusulkan
adalah **7 hari**, dan perlu dikonfirmasi sebelum implementasi.

## 7. Kebutuhan Fungsional

  -----------------------------------------------------------------------
  ID                      Modul                   Kebutuhan
  ----------------------- ----------------------- -----------------------
  FR-01                   Autentikasi             Sistem menyediakan
                                                  login untuk pengguna
                                                  terdaftar.

  FR-02                   Otorisasi               Sistem membatasi akses
                                                  berdasarkan peran
                                                  Pemilik/Admin dan
                                                  Kasir.

  FR-03                   Dashboard               Sistem menampilkan
                                                  ringkasan penjualan,
                                                  jumlah produk, stok
                                                  menipis, dan batch
                                                  kedaluwarsa/mendekati
                                                  kedaluwarsa.

  FR-04                   Kategori                Admin dapat menambah,
                                                  melihat, mengubah, dan
                                                  menghapus kategori
                                                  sesuai aturan
                                                  referensial.

  FR-05                   Produk                  Admin dapat menambah,
                                                  melihat, mengubah, dan
                                                  menghapus data produk
                                                  sesuai aturan
                                                  referensial.

  FR-06                   Pelanggan               Pengguna berwenang
                                                  dapat mengelola data
                                                  pelanggan.

  FR-07                   Stok Masuk              Admin dapat mencatat
                                                  penerimaan stok sebagai
                                                  batch baru.

  FR-08                   Batch                   Sistem menyimpan
                                                  produk, jumlah masuk,
                                                  stok tersisa, tanggal
                                                  masuk, dan tanggal
                                                  kedaluwarsa setiap
                                                  batch.

  FR-09                   Ringkasan Stok          Sistem menampilkan
                                                  jumlah stok produk
                                                  berdasarkan batch yang
                                                  masih dapat dijual.

  FR-10                   Kedaluwarsa             Sistem menampilkan
                                                  batch yang mendekati
                                                  atau telah melewati
                                                  tanggal kedaluwarsa.

  FR-11                   Transaksi               Kasir dapat membuat
                                                  transaksi penjualan
                                                  dengan satu atau lebih
                                                  produk.

  FR-12                   Detail Transaksi        Sistem menyimpan
                                                  kuantitas, harga satuan
                                                  saat transaksi,
                                                  subtotal, dan batch
                                                  yang digunakan.

  FR-13                   FEFO                    Sistem mengalokasikan
                                                  penjualan ke batch
                                                  layak jual dengan
                                                  tanggal kedaluwarsa
                                                  paling dekat terlebih
                                                  dahulu.

  FR-14                   Validasi Stok           Sistem menolak
                                                  penjualan apabila
                                                  jumlah stok layak jual
                                                  tidak mencukupi.

  FR-15                   Konsistensi Transaksi   Penyimpanan transaksi,
                                                  detail, dan pengurangan
                                                  stok dilakukan secara
                                                  atomik.

  FR-16                   Riwayat                 Pengguna berwenang
                                                  dapat melihat riwayat
                                                  transaksi.

  FR-17                   Laporan                 Sistem menyediakan
                                                  ringkasan penjualan
                                                  berdasarkan rentang
                                                  tanggal.

  FR-18                   Produk Terlaris         Sistem dapat
                                                  menampilkan produk
                                                  berdasarkan total
                                                  kuantitas terjual.

  FR-19                   Notifikasi Operasi      Sistem menampilkan
                                                  pesan berhasil atau
                                                  gagal untuk operasi
                                                  pengguna.

  FR-20                   Validasi Form           Sistem memvalidasi
                                                  input wajib dan batasan
                                                  nilai sebelum data
                                                  disimpan.
  -----------------------------------------------------------------------

## 8. Kebutuhan Informasi

  -----------------------------------------------------------------------
  ID                      Informasi               Isi
  ----------------------- ----------------------- -----------------------
  INF-01                  Produk                  Nama, kategori, harga
                                                  jual, satuan, dan batas
                                                  minimum stok

  INF-02                  Persediaan              Jumlah stok tersedia
                                                  per produk

  INF-03                  Batch                   Jumlah masuk, stok
                                                  tersisa, tanggal masuk,
                                                  dan tanggal kedaluwarsa

  INF-04                  Kedaluwarsa             Batch yang mendekati
                                                  atau telah melewati
                                                  tanggal kedaluwarsa

  INF-05                  Pelanggan               Nama dan informasi
                                                  kontak pelanggan

  INF-06                  Transaksi               Nomor transaksi,
                                                  tanggal, pelanggan
                                                  (jika ada), status, dan
                                                  total

  INF-07                  Detail Penjualan        Produk/batch,
                                                  kuantitas, harga
                                                  satuan, dan subtotal

  INF-08                  Pendapatan              Total nilai transaksi
                                                  berhasil dalam periode
                                                  yang dipilih

  INF-09                  Produk Terlaris         Produk dan jumlah unit
                                                  yang terjual dalam
                                                  periode tertentu

  INF-10                  Riwayat Persediaan      Catatan batch masuk dan
                                                  pemakaian batch dalam
                                                  penjualan
  -----------------------------------------------------------------------

## 9. Kebutuhan Data dan Rancangan Entitas Awal

Versi awal direncanakan menggunakan enam tabel inti agar sesuai dengan
batas minimum ruang lingkup proyek pada panduan.

  -----------------------------------------------------------------------
  Tabel                   Atribut utama           Relasi
  ----------------------- ----------------------- -----------------------
  `kategori`              `id_kategori` (PK),     Satu kategori memiliki
                          `nama_kategori`,        banyak produk
                          `deskripsi`             

  `produk`                `id_produk` (PK),       Produk terkait satu
                          `id_kategori` (FK),     kategori dan dapat
                          `nama_produk`,          memiliki banyak batch
                          `deskripsi`,            
                          `harga_jual`, `satuan`, 
                          `stok_minimum`          

  `pelanggan`             `id_pelanggan` (PK),    Pelanggan dapat
                          `nama_pelanggan`,       memiliki banyak
                          `no_hp`, `alamat`       transaksi

  `transaksi`             `id_transaksi` (PK),    Transaksi memiliki
                          `id_pelanggan` (FK      banyak detail
                          opsional),              
                          `tanggal_transaksi`,    
                          `total_harga`,          
                          `metode_pembayaran`,    
                          `status`                

  `batch_stok`            `id_batch` (PK),        Batch terkait satu
                          `id_produk` (FK),       produk dan dapat
                          `jumlah_masuk`,         digunakan oleh banyak
                          `stok_tersisa`,         detail transaksi
                          `tanggal_masuk`,        
                          `tanggal_kedaluwarsa`   

  `detail_transaksi`      `id_detail` (PK),       Detail menghubungkan
                          `id_transaksi` (FK),    transaksi dengan batch
                          `id_batch` (FK),        yang digunakan
                          `jumlah`,               
                          `harga_satuan`,         
                          `subtotal`              
  -----------------------------------------------------------------------

### 9.1 Catatan Model Data

-   Stok produk merupakan agregasi stok tersisa dari batch yang masih
    layak dijual, bukan angka yang diedit terpisah tanpa sinkronisasi.
-   Satu transaksi dapat menggunakan lebih dari satu batch untuk produk
    yang sama jika satu batch tidak mencukupi.
-   `harga_satuan` menyimpan harga pada saat transaksi agar riwayat
    transaksi tidak berubah ketika harga produk diperbarui.
-   `subtotal` dihitung dari jumlah dikalikan harga satuan.
-   `total_harga` transaksi merupakan penjumlahan subtotal seluruh
    detail transaksi.
-   Penghapusan data master yang sudah digunakan dalam transaksi perlu
    dibatasi atau menggunakan penonaktifan data, agar riwayat tetap
    terjaga.
-   Kebutuhan pencatatan pembatalan transaksi dan pengembalian stok
    perlu ditetapkan secara eksplisit sebelum implementasi.

## 10. Business Rules

  -----------------------------------------------------------------------
  ID                                  Aturan
  ----------------------------------- -----------------------------------
  BR-01                               Setiap produk harus terhubung
                                      dengan satu kategori yang valid.

  BR-02                               Nama kategori wajib diisi.

  BR-03                               Nama produk wajib diisi.

  BR-04                               Harga jual harus lebih besar dari
                                      nol.

  BR-05                               Batas minimum stok tidak boleh
                                      negatif.

  BR-06                               Setiap batch harus terhubung dengan
                                      satu produk yang valid.

  BR-07                               Jumlah stok masuk harus lebih besar
                                      dari nol.

  BR-08                               Stok tersisa tidak boleh negatif
                                      dan tidak boleh melebihi jumlah
                                      stok masuk.

  BR-09                               Tanggal kedaluwarsa tidak boleh
                                      lebih awal dari tanggal masuk.

  BR-10                               Transaksi yang berhasil harus
                                      memiliki minimal satu detail
                                      transaksi.

  BR-11                               Jumlah pada detail transaksi harus
                                      lebih besar dari nol.

  BR-12                               Penjualan tidak boleh melebihi
                                      jumlah stok layak jual.

  BR-13                               Batch kedaluwarsa tidak boleh
                                      dialokasikan untuk penjualan.

  BR-14                               Alokasi stok mengikuti FEFO:
                                      tanggal kedaluwarsa paling dekat
                                      digunakan lebih dahulu.

  BR-15                               Jika tanggal kedaluwarsa sama,
                                      sistem menggunakan aturan urutan
                                      tambahan yang konsisten, misalnya
                                      tanggal masuk paling awal.

  BR-16                               Stok batch berkurang hanya jika
                                      transaksi berhasil disimpan.

  BR-17                               Jika transaksi gagal, penyimpanan
                                      transaksi, detail, dan perubahan
                                      stok harus dibatalkan bersama-sama.

  BR-18                               Total transaksi sama dengan jumlah
                                      seluruh subtotal detail transaksi.

  BR-19                               Stok menipis jika jumlah stok layak
                                      jual sama dengan atau di bawah
                                      batas minimum stok produk.

  BR-20                               Pelanggan boleh tidak dipilih;
                                      transaksi tanpa identitas pelanggan
                                      dicatat sebagai pelanggan umum.

  BR-21                               Transaksi harus memiliki status
                                      yang jelas. Transaksi yang
                                      dibatalkan tidak dihitung sebagai
                                      penjualan berhasil.

  BR-22                               Perubahan harga produk tidak
                                      mengubah harga satuan pada
                                      transaksi yang sudah tersimpan.
  -----------------------------------------------------------------------

## 11. Kebutuhan Non-Fungsional

  -----------------------------------------------------------------------
  ID                      Kategori                Kebutuhan
  ----------------------- ----------------------- -----------------------
  NFR-01                  Kemudahan penggunaan    Antarmuka mudah
                                                  dipahami oleh pemilik
                                                  usaha dan kasir.

  NFR-02                  Konsistensi data        Operasi transaksi dan
                                                  pengurangan stok
                                                  menjaga konsistensi
                                                  database.

  NFR-03                  Keamanan                Password disimpan dalam
                                                  bentuk hash, bukan teks
                                                  biasa.

  NFR-04                  Otorisasi               Endpoint API memeriksa
                                                  hak akses pengguna
                                                  sesuai peran.

  NFR-05                  Validasi                Validasi dilakukan pada
                                                  frontend dan backend;
                                                  constraint penting
                                                  diterapkan di database.

  NFR-06                  Kompatibilitas          Aplikasi dapat
                                                  digunakan melalui
                                                  browser desktop modern.

  NFR-07                  Pemeliharaan            Struktur kode dan
                                                  database dibuat modular
                                                  serta terdokumentasi.

  NFR-08                  Keandalan               Kegagalan transaksi
                                                  tidak boleh
                                                  meninggalkan perubahan
                                                  stok parsial.

  NFR-09                  Privasi                 Pengujian menggunakan
                                                  data dummy dan tidak
                                                  memuat kredensial pada
                                                  source code.

  NFR-10                  Performa dasar          Query utama diuji
                                                  menggunakan
                                                  `EXPLAIN ANALYZE` dan
                                                  hasil aktual
                                                  didokumentasikan.
  -----------------------------------------------------------------------

## 12. Kriteria Penerimaan

Produk versi proyek akhir dinyatakan memenuhi kebutuhan utama apabila:

1.  Pengguna yang valid dapat login dan akses dibatasi sesuai peran.
2.  Admin dapat melakukan CRUD pada kategori dan produk.
3.  Admin dapat mencatat batch stok dengan tanggal masuk dan kedaluwarsa
    yang valid.
4.  Sistem dapat menampilkan stok dan status kedaluwarsa berdasarkan
    batch.
5.  Kasir dapat membuat transaksi dengan satu atau lebih produk.
6.  Sistem menerapkan FEFO dan tidak menggunakan batch kedaluwarsa.
7.  Sistem menolak transaksi ketika stok layak jual tidak mencukupi.
8.  Transaksi berhasil menyimpan header dan detail serta mengurangi stok
    secara konsisten.
9.  Kegagalan transaksi tidak mengubah stok.
10. Sistem dapat menampilkan riwayat dan laporan penjualan.
11. Constraint PK, FK, NOT NULL, UNIQUE, dan CHECK yang relevan telah
    diuji.
12. React terhubung ke PostgreSQL melalui backend/API.

## 13. Rencana Pengujian

Pengujian mengikuti empat kelompok utama dalam panduan proyek.

### 13.1 Data Validation

Contoh skenario: - Nama produk kosong harus ditolak. - Harga nol atau
negatif harus ditolak. - Jumlah stok masuk nol atau negatif harus
ditolak. - Tanggal kedaluwarsa sebelum tanggal masuk harus ditolak. -
Kuantitas penjualan nol atau negatif harus ditolak.

### 13.2 Data Integrity

Contoh skenario: - Produk dengan kategori yang tidak ada harus ditolak
oleh FK. - Batch dengan produk yang tidak ada harus ditolak. - Detail
transaksi dengan transaksi atau batch yang tidak ada harus ditolak. -
Penghapusan data master yang masih direferensikan harus ditangani sesuai
kebijakan integritas.

### 13.3 Query Testing

Contoh query yang diuji: - Menampilkan produk beserta kategori dan stok
tersedia. - Menampilkan batch yang mendekati atau telah kedaluwarsa. -
Menghitung total penjualan berdasarkan periode. - Menampilkan produk
terlaris. - Menampilkan riwayat transaksi beserta detail produk.

### 13.4 Basic Performance Testing

Gunakan `EXPLAIN ANALYZE` untuk menguji: - Pencarian produk berdasarkan
primary key. - Query JOIN produk, batch, transaksi, dan detail. - Query
laporan penjualan dan agregasi.

Waktu eksekusi harus diambil dari hasil pengujian aktual, bukan
diperkirakan atau dibuat-buat.

## 14. Teknologi yang Digunakan

  Komponen              Teknologi
  --------------------- ---------------------------
  Frontend              React
  Backend               API
  Database              PostgreSQL
  Komunikasi aplikasi   HTTP/JSON API
  Dokumentasi           Markdown
  Pengujian database    SQL dan `EXPLAIN ANALYZE`

Framework backend, library autentikasi, dan deployment dapat ditetapkan
oleh kelompok sesuai kemampuan dan kebutuhan implementasi.

## 15. Asumsi dan Keputusan yang Masih Perlu Dikonfirmasi

Hal-hal berikut belum dianggap keputusan final dan perlu disepakati
sebelum implementasi:

1.  Periode peringatan kedaluwarsa, dengan usulan awal 7 hari.
2.  Apakah transaksi yang sudah berhasil boleh dibatalkan; jika boleh,
    bagaimana stok dikembalikan.
3.  Apakah pembayaran dicatat hanya sebagai metode pembayaran atau perlu
    status pembayaran terpisah.
4.  Apakah kasir boleh melihat laporan atau hanya pemilik/admin.
5.  Apakah produk yang sudah pernah digunakan dalam transaksi akan
    dinonaktifkan daripada dihapus.
6.  Apakah data pelanggan wajib dicatat atau transaksi pelanggan umum
    menjadi pilihan default.

## 16. Batas Keberhasilan Proyek

Keberhasilan FreshStock tidak hanya diukur dari tampilan antarmuka,
tetapi dari kesesuaian antara kebutuhan, rancangan basis data,
implementasi, dan hasil pengujian.

Indikator keberhasilan: - Struktur database terdiri dari sekitar 4--6
tabel yang saling berhubungan dan relevan. - Primary key, foreign key,
dan constraint diterapkan. - CRUD entitas utama berjalan. - Minimal satu
proses transaksi melibatkan lebih dari satu tabel. - Minimal satu query
laporan atau ringkasan tersedia. - Aplikasi React terhubung ke
PostgreSQL melalui backend/API. - Pengujian validasi data, integritas,
query, dan performa dasar terdokumentasi. - Source code, script SQL,
laporan, slide, dan demonstrasi dapat disiapkan sesuai panduan proyek.

------------------------------------------------------------------------

**Dokumen ini merupakan PRD versi awal.** Perubahan kebutuhan harus
disepakati kelompok dan diselaraskan dengan ERD, skema relasional,
implementasi, serta skenario pengujian agar seluruh bagian proyek tetap
konsisten.
