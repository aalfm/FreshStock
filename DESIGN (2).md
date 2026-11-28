# DESIGN.md --- FreshStock UMKM

> Dokumen acuan desain antarmuka (UI) dan pengalaman pengguna (UX) untuk
> FreshStock UMKM.\
> Versi: 1.0 · Tanggal: 27 November 2026\
> Platform: Web app · Target: UMKM makanan dan minuman skala kecil
> dengan satu toko

------------------------------------------------------------------------

## 1. Ringkasan Arah Desain

FreshStock UMKM adalah aplikasi operasional untuk membantu pemilik usaha
dan kasir mengelola produk, persediaan berbasis batch, tanggal
kedaluwarsa, serta transaksi penjualan. Antarmuka harus terasa **segar,
bersih, praktis, dan mudah dipahami**, terutama oleh pengguna yang tidak
selalu terbiasa menggunakan aplikasi inventori.

### Referensi visual

Gambar referensi FreshCart digunakan sebagai inspirasi visual, bukan
sebagai struktur fitur. Karakter visual yang diadaptasi:

-   Identitas hijau yang memberi kesan segar, alami, dan berhubungan
    dengan produk makanan.
-   Latar putih atau hijau sangat muda agar konten mudah dibaca.
-   Kartu dengan sudut membulat dan pemisah yang halus.
-   Informasi penting ditampilkan melalui hierarki ukuran teks, angka,
    dan label status.
-   Tombol aksi utama menggunakan warna hijau yang konsisten.
-   Ilustrasi atau foto produk dapat digunakan pada halaman katalog
    produk, tetapi tidak menjadi elemen dominan pada dashboard
    operasional.

### Prinsip desain

1.  **Informasi lebih penting daripada dekorasi.** Stok, kedaluwarsa,
    dan penjualan harus mudah ditemukan.
2.  **Status harus terbaca cepat.** Gunakan label teks dan warna untuk
    stok aman, menipis, mendekati kedaluwarsa, dan kedaluwarsa.
3.  **Aksi utama selalu jelas.** Pengguna harus mudah menemukan aksi
    seperti Tambah Produk, Catat Stok Masuk, dan Buat Transaksi.
4.  **Minimalkan kesalahan input.** Form memiliki label, petunjuk,
    validasi, dan konfirmasi yang jelas.
5.  **Konsisten antarhalaman.** Navigasi, tombol, tabel, form, dan
    notifikasi menggunakan pola yang sama.

------------------------------------------------------------------------

## 2. Identitas Visual

### 2.1 Nama dan karakter

-   Nama produk: **FreshStock UMKM**
-   Karakter: fresh, reliable, simple, organized.
-   Gaya visual: modern dashboard, clean interface, soft rounded
    surfaces.
-   Hindari tampilan yang terlalu ramai, terlalu dekoratif, atau
    menyerupai marketplace konsumen.

### 2.2 Palet warna

Gunakan hijau sebagai warna identitas dan warna netral untuk menjaga
keterbacaan.

  -----------------------------------------------------------------------
  Token             Warna             Hex               Penggunaan
  ----------------- ----------------- ----------------- -----------------
  Primary           Fresh Green       `#2F7D45`         Tombol utama,
                                                        navigasi aktif,
                                                        tautan penting

  Primary Hover     Deep Green        `#256638`         Hover tombol dan
                                                        elemen primer

  Primary Soft      Pale Green        `#EAF4E8`         Latar sorotan,
                                                        kartu informasi
                                                        ringan

  Secondary         Leaf Green        `#79A96B`         Aksen sekunder,
                                                        ikon dekoratif

  Background        Soft Canvas       `#F7F9F5`         Latar utama
                                                        aplikasi

  Surface           White             `#FFFFFF`         Kartu, modal,
                                                        tabel, form

  Text Primary      Forest Ink        `#1F2D23`         Judul dan teks
                                                        utama

  Text Secondary    Muted Green Gray  `#68756B`         Deskripsi,
                                                        metadata, label

  Border            Soft Border       `#E4EAE2`         Garis pembatas
                                                        dan outline

  Success           Green             `#27834A`         Berhasil, stok
                                                        aman

  Warning           Amber             `#D99122`         Stok menipis,
                                                        mendekati
                                                        kedaluwarsa

  Danger            Red               `#D84B45`         Kedaluwarsa,
                                                        gagal, aksi
                                                        destruktif

  Info              Blue              `#3D7DB8`         Informasi umum
  -----------------------------------------------------------------------

**Aturan penggunaan warna:**

-   Primary digunakan untuk satu aksi utama pada satu area.
-   Status tidak boleh hanya dibedakan melalui warna; selalu sertakan
    teks seperti "Stok Menipis".
-   Warna danger hanya digunakan untuk kondisi yang membutuhkan
    perhatian atau tindakan berisiko.
-   Pastikan teks memiliki kontras yang memadai dengan latar.

### 2.3 Tipografi

Gunakan font sans-serif modern seperti **Inter**, **Plus Jakarta Sans**,
atau system sans-serif sebagai fallback.

  Elemen            Ukuran rekomendasi   Weight
  --------------- -------------------- --------
  Page title                 24--28 px      700
  Section title              16--18 px      600
  Card metric                26--32 px      700
  Body                           14 px      400
  Table content              13--14 px      400
  Label                      12--13 px      500
  Helper text                    12 px      400
  Button                     13--14 px      600

Gunakan line-height yang nyaman dan hindari terlalu banyak variasi
ukuran font.

### 2.4 Bentuk dan elevasi

-   Radius kartu: 12--16 px.
-   Radius input dan tombol: 8--10 px.
-   Border: 1 px solid `#E4EAE2`.
-   Shadow: sangat halus, hanya untuk memisahkan kartu dari latar.
-   Jarak antarkomponen mengikuti skala 4 atau 8 px.
-   Hindari bayangan tebal dan efek glassmorphism yang mengurangi kesan
    profesional.

### 2.5 Ikon dan ilustrasi

-   Gunakan ikon bergaya outline dengan ketebalan konsisten.
-   Ikon harus membantu mengenali fungsi, bukan sekadar dekorasi.
-   Gunakan ikon untuk Dashboard, Produk, Kategori, Inventori,
    Pelanggan, Transaksi, dan Laporan.
-   Foto produk dapat digunakan pada daftar atau detail produk bila
    tersedia. Jika tidak ada foto, gunakan placeholder netral dengan
    ikon kategori.

------------------------------------------------------------------------

## 3. Struktur Aplikasi dan Navigasi

Aplikasi menggunakan pola **admin dashboard** dengan sidebar di sisi
kiri dan area konten utama di sisi kanan.

### 3.1 Layout utama

**Sidebar kiri** - Logo FreshStock. - Label atau identitas toko
(opsional). - Menu navigasi. - Informasi pengguna yang sedang login di
bagian bawah. - Tombol logout.

**Topbar** - Breadcrumb atau judul konteks halaman. - Pencarian
(opsional, terutama untuk produk/transaksi). - Informasi pengguna atau
avatar. - Aksi tambahan sesuai kebutuhan halaman.

**Main content** - Judul halaman dan deskripsi singkat. - Tombol aksi
utama di sisi kanan judul. - Filter atau tab bila diperlukan. - Konten
berupa ringkasan, tabel, daftar, grafik, atau form.

### 3.2 Menu navigasi

  -----------------------------------------------------------------------
  Menu                    Tujuan                  Hak akses
  ----------------------- ----------------------- -----------------------
  Dashboard               Ringkasan operasional   Pemilik/Admin
                          usaha                   

  Produk                  Mengelola data produk   Pemilik/Admin

  Kategori                Mengelola kategori      Pemilik/Admin
                          produk                  

  Inventori               Melihat stok dan batch  Pemilik/Admin

  Stok Masuk              Mencatat penerimaan     Pemilik/Admin
                          batch baru              

  Pelanggan               Mengelola data          Pengguna berwenang
                          pelanggan               

  Penjualan / POS         Membuat transaksi       Kasir, Pemilik/Admin

  Riwayat Transaksi       Melihat transaksi       Sesuai kebijakan akses
                          tersimpan               

  Laporan                 Ringkasan penjualan     Pemilik/Admin secara
                          berdasarkan periode     default
  -----------------------------------------------------------------------

Navigasi harus mengikuti otorisasi dari backend. Menyembunyikan menu
pada frontend tidak menggantikan pemeriksaan hak akses di API.

------------------------------------------------------------------------

## 4. Spesifikasi Halaman

## 4.1 Login

**Tujuan:** memberikan akses kepada pengguna terdaftar.

**Susunan:** - Logo dan nama FreshStock UMKM. - Judul "Selamat datang
kembali". - Deskripsi singkat untuk masuk ke akun. - Input
email/username sesuai skema autentikasi yang dipilih. - Input password
dengan opsi tampil/sembunyikan. - Tombol "Masuk". - Pesan validasi atau
kegagalan login.

**Perilaku:** - Field wajib divalidasi. - Password tidak ditampilkan
secara default. - Pesan error tidak membocorkan apakah detail akun
tertentu terdaftar. - Pengguna diarahkan ke halaman sesuai perannya
setelah login berhasil.

## 4.2 Dashboard

**Tujuan:** memberi gambaran cepat mengenai kondisi usaha.

**Header halaman:** - Sapaan singkat. - Judul "Dashboard". - Tanggal
atau periode data. - Aksi cepat: "Catat Stok Masuk" dan/atau "Buat
Transaksi" sesuai peran.

**Kartu ringkasan utama:** 1. Total Produk --- jumlah produk terdaftar.
2. Stok Tersedia --- jumlah unit yang masih layak dijual. 3. Stok
Menipis --- jumlah produk dengan stok layak jual sama dengan atau di
bawah stok minimum. 4. Pendapatan --- total transaksi berhasil pada
periode yang dipilih.

**Area informasi lanjutan:** - Grafik penjualan berdasarkan periode. -
Daftar batch mendekati kedaluwarsa. - Daftar batch kedaluwarsa. - Produk
terlaris berdasarkan jumlah unit terjual. - Transaksi terbaru.

**Prioritas visual:** - Kartu ringkasan berada di bagian atas. -
Peringatan kedaluwarsa dan stok menipis terlihat tanpa perlu menggulir
terlalu jauh. - Gunakan angka besar, label ringkas, dan ikon pendukung.

**Catatan data:** nilai dashboard harus berasal dari query database
aktual. Jangan menggunakan angka statis pada implementasi akhir kecuali
sebagai data seed/demo yang diberi label.

## 4.3 Produk

**Tujuan:** mengelola data master produk.

**Komponen:** - Judul "Produk" dan deskripsi singkat. - Tombol "Tambah
Produk". - Search berdasarkan nama produk. - Filter kategori. - Tabel
produk.

**Kolom tabel yang disarankan:** - Nama Produk - Kategori - Harga Jual -
Satuan - Stok Tersedia - Stok Minimum - Status Stok - Aksi

**Form tambah/edit produk:** - Nama produk (wajib). - Kategori
(wajib). - Deskripsi (opsional). - Harga jual (harus lebih besar dari
nol). - Satuan. - Batas minimum stok (tidak boleh negatif).

**Aksi:** lihat detail, edit, dan hapus sesuai aturan referensial. Jika
produk sudah digunakan dalam transaksi, pertimbangkan penonaktifan
daripada penghapusan permanen agar riwayat tetap terjaga.

## 4.4 Kategori

**Tujuan:** mengelompokkan produk.

**Komponen:** - Judul "Kategori". - Tombol "Tambah Kategori". - Tabel
nama kategori, deskripsi, jumlah produk (jika tersedia), dan aksi.

**Form:** - Nama kategori (wajib). - Deskripsi (opsional).

**Validasi:** - Nama kategori tidak boleh kosong. - Tangani kategori
yang masih direferensikan oleh produk sesuai aturan integritas database.

## 4.5 Inventori

**Tujuan:** memantau jumlah stok layak jual dan kondisi setiap batch.

**Bagian ringkasan:** - Total stok layak jual. - Produk stok menipis. -
Batch mendekati kedaluwarsa. - Batch kedaluwarsa.

**Tabel inventori per batch:** - Nama Produk - Kode/ID Batch - Jumlah
Masuk - Stok Tersisa - Tanggal Masuk - Tanggal Kedaluwarsa - Status
Batch

**Filter:** - Pencarian nama produk. - Kategori. - Status batch: Semua,
Aman, Mendekati Kedaluwarsa, Kedaluwarsa. - Rentang tanggal kedaluwarsa.

**Aturan tampilan status:** - Aman: hijau. - Mendekati kedaluwarsa:
amber. - Kedaluwarsa: merah. - Status selalu ditampilkan dalam bentuk
badge dengan teks.

Batch kedaluwarsa harus ditandai dengan jelas dan tidak boleh tersedia
untuk transaksi penjualan.

## 4.6 Stok Masuk

**Tujuan:** mencatat penerimaan stok sebagai batch baru.

**Form:** - Pilih produk. - Jumlah stok masuk. - Tanggal masuk. -
Tanggal kedaluwarsa. - Catatan (opsional, bila diimplementasikan).

**Perilaku:** - Jumlah harus lebih besar dari nol. - Tanggal kedaluwarsa
tidak boleh lebih awal dari tanggal masuk. - Setiap penerimaan membuat
catatan batch baru, bukan menimpa batch sebelumnya. - Setelah berhasil,
tampilkan notifikasi dan perbarui ringkasan inventori.

## 4.7 Pelanggan

**Tujuan:** menyimpan informasi pelanggan bila diperlukan.

**Komponen:** - Tombol "Tambah Pelanggan". - Pencarian nama atau nomor
telepon. - Tabel nama pelanggan, nomor HP, alamat, dan aksi.

**Form:** - Nama pelanggan. - Nomor HP. - Alamat.

Pelanggan bersifat opsional pada transaksi. Sediakan pilihan "Pelanggan
Umum" agar kasir dapat menyelesaikan transaksi tanpa memilih identitas
pelanggan.

## 4.8 Penjualan / POS

**Tujuan:** membantu kasir membuat transaksi dengan cepat dan akurat.

**Susunan desktop:** - Area kiri: pencarian dan daftar produk yang dapat
dijual. - Area kanan: keranjang transaksi, pelanggan (opsional),
ringkasan subtotal dan total, serta tombol penyelesaian transaksi.

**Informasi produk:** - Nama produk. - Harga jual. - Stok layak jual. -
Status ketersediaan.

**Keranjang:** - Nama produk. - Kuantitas. - Harga satuan. - Subtotal. -
Aksi ubah jumlah atau hapus item.

**Ringkasan pembayaran:** - Subtotal. - Total. - Metode pembayaran. -
Tombol "Selesaikan Transaksi".

**Aturan interaksi penting:** - Sistem hanya menawarkan atau menerima
produk dengan stok layak jual. - Kuantitas tidak boleh nol atau
negatif. - Jika stok tidak mencukupi, tampilkan pesan yang jelas dan
jangan menyimpan transaksi. - Pengurangan batch mengikuti FEFO: batch
dengan tanggal kedaluwarsa paling dekat digunakan terlebih dahulu,
selama belum kedaluwarsa dan masih memiliki stok. - Jika satu batch
tidak mencukupi, sistem mengambil kekurangan dari batch berikutnya. -
Penyimpanan transaksi, detail transaksi, dan pengurangan stok harus
dilakukan secara atomik di backend/database. - Jika proses gagal,
seluruh perubahan dibatalkan. - Setelah berhasil, tampilkan ringkasan
transaksi dan nomor transaksi.

**Catatan desain:** FEFO merupakan proses sistem. UI cukup menampilkan
informasi batch atau ringkasan alokasi bila diperlukan; kasir tidak
perlu memilih batch secara manual pada alur normal.

## 4.9 Riwayat Transaksi

**Tujuan:** melihat transaksi yang sudah tercatat.

**Kolom tabel:** - Nomor Transaksi - Tanggal - Pelanggan - Total -
Metode Pembayaran - Status - Aksi Detail

**Filter:** - Rentang tanggal. - Status transaksi. - Pencarian nomor
transaksi.

**Detail transaksi:** - Informasi header transaksi. - Daftar produk dan
kuantitas. - Harga satuan saat transaksi. - Subtotal per detail. - Total
transaksi. - Informasi batch yang digunakan bila ditampilkan.

Harga pada riwayat harus menggunakan `harga_satuan` yang tersimpan saat
transaksi, bukan harga produk terkini.

## 4.10 Laporan

**Tujuan:** membantu pemilik memantau hasil penjualan.

**Komponen:** - Filter rentang tanggal. - Total pendapatan dari
transaksi berhasil. - Jumlah transaksi berhasil. - Total unit terjual. -
Grafik penjualan berdasarkan waktu. - Daftar produk terlaris berdasarkan
kuantitas terjual.

Transaksi berstatus dibatalkan tidak boleh dihitung sebagai penjualan
berhasil. Format ekspor laporan dapat ditambahkan hanya jika disepakati
sebagai kebutuhan pengembangan.

------------------------------------------------------------------------

## 5. Komponen UI

### 5.1 Tombol

  -----------------------------------------------------------------------
  Jenis                   Gaya                    Contoh
  ----------------------- ----------------------- -----------------------
  Primary                 Hijau solid, teks putih Tambah Produk, Simpan,
                                                  Selesaikan Transaksi

  Secondary               Putih, border netral    Batal, Kembali

  Tertiary                Transparan, teks hijau  Lihat Detail

  Danger                  Merah solid atau teks   Hapus
                          merah                   

  Icon button             Ikon dengan area klik   Edit, Tutup, Filter
                          cukup                   
  -----------------------------------------------------------------------

Setiap tombol memiliki state default, hover, focus, disabled, dan
loading.

### 5.2 Input dan form

-   Label selalu terlihat; jangan hanya mengandalkan placeholder.
-   Tandai field wajib.
-   Helper text digunakan untuk format atau aturan input.
-   Error ditampilkan dekat field terkait.
-   Input angka memiliki batasan minimum yang sesuai.
-   Date picker digunakan untuk tanggal masuk dan kedaluwarsa.
-   Tombol submit dinonaktifkan atau menampilkan loading selama proses
    penyimpanan.

### 5.3 Tabel

-   Header tabel memiliki kontras yang cukup.
-   Baris memiliki tinggi yang nyaman dibaca.
-   Angka harga dan kuantitas diratakan secara konsisten.
-   Aksi ditempatkan pada kolom terakhir.
-   Sediakan empty state, loading state, dan error state.
-   Pada layar kecil, tabel dapat menggunakan horizontal scroll atau
    berubah menjadi kartu ringkas.

### 5.4 Badge status

  Status                  Warna        Contoh teks
  ----------------------- ------------ --------------------
  Aman                    Hijau        Stok Aman
  Menipis                 Amber        Stok Menipis
  Mendekati Kedaluwarsa   Amber        Segera Kedaluwarsa
  Kedaluwarsa             Merah        Kedaluwarsa
  Berhasil                Hijau        Berhasil
  Dibatalkan              Merah/abu    Dibatalkan
  Pending/Proses          Biru/amber   Diproses

### 5.5 Modal dan dialog

Gunakan modal untuk form singkat atau konfirmasi yang membutuhkan fokus.
Untuk form yang panjang, gunakan halaman khusus.

Dialog hapus harus menyebutkan data yang akan dihapus dan
konsekuensinya. Jangan menghapus data yang masih direferensikan tanpa
kebijakan integritas yang jelas.

### 5.6 Notifikasi

-   Success: operasi berhasil.
-   Error: operasi gagal.
-   Warning: tindakan perlu perhatian.
-   Info: informasi tambahan.

Pesan harus spesifik, misalnya "Batch stok berhasil ditambahkan" atau
"Stok layak jual tidak mencukupi", bukan hanya "Terjadi kesalahan".

------------------------------------------------------------------------

## 6. State dan Feedback

Setiap halaman yang mengambil atau mengubah data harus memiliki state
berikut:

1.  **Loading:** tampilkan skeleton atau indikator proses.
2.  **Success:** tampilkan data atau konfirmasi keberhasilan.
3.  **Empty:** jelaskan bahwa data belum tersedia dan berikan aksi
    berikutnya jika relevan.
4.  **Error:** jelaskan kegagalan dan cara mencoba kembali.
5.  **Disabled:** tampilkan aksi yang tidak dapat digunakan dengan
    alasan yang jelas bila diperlukan.

Contoh empty state: - Produk kosong: "Belum ada produk. Tambahkan produk
pertama untuk mulai mengelola inventori." - Batch kosong: "Belum ada
stok masuk untuk produk ini." - Transaksi kosong: "Belum ada transaksi
pada periode ini."

------------------------------------------------------------------------

## 7. Responsivitas

Target utama adalah desktop karena aplikasi digunakan untuk operasional
satu toko, tetapi layout tetap harus nyaman pada tablet dan ponsel.

  -----------------------------------------------------------------------
  Ukuran layar                        Perilaku
  ----------------------------------- -----------------------------------
  Desktop ≥ 1200 px                   Sidebar tetap terlihat, dashboard
                                      multi-kolom, tabel penuh

  Tablet 768--1199 px                 Sidebar dapat diciutkan, kartu
                                      menjadi 2 kolom, tabel dapat
                                      digulir horizontal

  Mobile \< 768 px                    Navigasi menjadi drawer, kartu satu
                                      kolom, form satu kolom, aksi utama
                                      mudah dijangkau
  -----------------------------------------------------------------------

**Ketentuan:** - Hindari elemen yang menyebabkan horizontal overflow
pada keseluruhan halaman. - Tabel boleh memiliki scroll horizontal pada
kontainernya. - Tombol utama memiliki area sentuh yang cukup. - Pada POS
mobile, keranjang harus tetap mudah diakses dan total transaksi terlihat
jelas.

------------------------------------------------------------------------

## 8. Aksesibilitas dan Kemudahan Penggunaan

-   Gunakan kontras teks dan latar yang memadai.
-   Semua input memiliki label.
-   Ikon-only button memiliki accessible name atau tooltip.
-   Navigasi dapat digunakan dengan keyboard.
-   Focus state harus terlihat.
-   Jangan menyampaikan status hanya dengan warna.
-   Gunakan istilah operasional yang familiar bagi pemilik usaha dan
    kasir.
-   Format tanggal, mata uang, dan angka mengikuti kebiasaan Indonesia;
    contoh mata uang `Rp10.000`.

------------------------------------------------------------------------

## 9. Aturan UX yang Berasal dari Business Rules

Desain harus mendukung aturan bisnis berikut, tetapi validasi final
tetap dilakukan pada backend dan database.

  -----------------------------------------------------------------------
  Aturan                              Dampak pada UI
  ----------------------------------- -----------------------------------
  Harga jual \> 0                     Validasi harga pada form produk

  Stok minimum ≥ 0                    Tolak nilai negatif

  Jumlah stok masuk \> 0              Validasi form stok masuk

  Kedaluwarsa ≥ tanggal masuk         Tanggal tidak valid ditolak

  Stok tersisa tidak negatif          Tidak menyediakan aksi yang dapat
                                      menghasilkan stok negatif

  Batch kedaluwarsa tidak dapat       Produk dengan stok hanya dari batch
  dijual                              kedaluwarsa tidak tersedia untuk
                                      POS

  Penjualan mengikuti FEFO            Alokasi batch dilakukan otomatis
                                      oleh sistem

  Stok layak jual harus cukup         Cegah transaksi jika kuantitas
                                      melebihi stok

  Transaksi berhasil memiliki detail  Keranjang tidak boleh kosong saat
                                      submit

  Total = jumlah subtotal             Total dihitung konsisten dari
                                      detail transaksi

  Transaksi batal tidak dihitung      Status terlihat pada riwayat dan
  sebagai penjualan                   laporan

  Harga transaksi tidak berubah       Riwayat menampilkan harga saat
                                      transaksi
  -----------------------------------------------------------------------

**Periode peringatan kedaluwarsa:** PRD mengusulkan 7 hari, tetapi
nilainya masih perlu dikonfirmasi. Jangan mengunci angka ini sebagai
keputusan final sebelum disepakati.

------------------------------------------------------------------------

## 10. Konten dan Microcopy

Gunakan bahasa Indonesia yang ringkas, jelas, dan konsisten.

  -----------------------------------------------------------------------
  Konteks                             Microcopy
  ----------------------------------- -----------------------------------
  Dashboard                           "Pantau kondisi stok dan penjualan
                                      tokomu."

  Tambah produk                       "Lengkapi informasi produk untuk
                                      mulai mencatat persediaan."

  Stok masuk                          "Setiap stok masuk akan dicatat
                                      sebagai batch baru."

  FEFO                                "Stok dengan tanggal kedaluwarsa
                                      terdekat akan digunakan lebih
                                      dahulu."

  Stok tidak cukup                    "Stok layak jual tidak mencukupi
                                      untuk jumlah tersebut."

  Batch kedaluwarsa                   "Batch ini sudah melewati tanggal
                                      kedaluwarsa dan tidak dapat
                                      dijual."

  Berhasil simpan                     "Data berhasil disimpan."

  Gagal simpan                        "Data belum berhasil disimpan.
                                      Silakan coba kembali."

  Konfirmasi transaksi                "Periksa kembali item dan total
                                      sebelum menyelesaikan transaksi."
  -----------------------------------------------------------------------

Hindari istilah teknis database pada antarmuka pengguna. Istilah FEFO
dapat dijelaskan dengan bahasa operasional seperti "Kedaluwarsa Terdekat
Digunakan Dahulu".

------------------------------------------------------------------------

## 11. Data Demo dan Foto Produk

-   Gunakan data dummy yang realistis untuk pengembangan dan
    demonstrasi.
-   Jangan menggunakan data pribadi sensitif.
-   Nama produk, kategori, harga, satuan, dan tanggal batch harus saling
    masuk akal.
-   Foto produk bersifat pendukung dan tidak boleh mengganggu
    keterbacaan tabel.
-   Status kedaluwarsa pada data demo harus konsisten dengan tanggal
    yang digunakan ketika aplikasi dijalankan.
-   Tandai data contoh bila berpotensi disalahartikan sebagai data
    operasional nyata.

------------------------------------------------------------------------

## 12. Batasan Desain Sesuai Ruang Lingkup PRD

Jangan menambahkan elemen UI yang mengesankan fitur berikut sudah
tersedia, karena fitur tersebut berada di luar ruang lingkup versi awal:

-   Multi-cabang atau multi-gudang.
-   Akuntansi dan pembukuan keuangan lengkap.
-   Penggajian karyawan.
-   Payment gateway atau pembayaran eksternal.
-   Integrasi marketplace atau layanan pengiriman.
-   Aplikasi mobile native.
-   Prediksi permintaan berbasis machine learning.
-   Pemesanan otomatis kepada pemasok.

Metode pembayaran boleh dicatat sesuai kebutuhan PRD, tetapi jangan
menampilkan integrasi pembayaran eksternal jika belum dibangun.

------------------------------------------------------------------------

## 13. Checklist Implementasi Desain

### Fondasi

-   [ ] Warna, tipografi, radius, spacing, dan shadow konsisten.
-   [ ] Sidebar dan topbar konsisten di seluruh halaman.
-   [ ] Navigasi menyesuaikan role pengguna.
-   [ ] Semua halaman memiliki judul dan deskripsi yang jelas.

### Halaman

-   [ ] Login.
-   [ ] Dashboard.
-   [ ] Produk.
-   [ ] Kategori.
-   [ ] Inventori dan status batch.
-   [ ] Stok Masuk.
-   [ ] Pelanggan.
-   [ ] Penjualan / POS.
-   [ ] Riwayat Transaksi.
-   [ ] Laporan.

### Interaksi

-   [ ] Form memiliki validasi dan helper text.
-   [ ] Tombol memiliki loading dan disabled state.
-   [ ] Tabel memiliki loading, empty, dan error state.
-   [ ] Dialog konfirmasi tersedia untuk aksi destruktif.
-   [ ] Pesan sukses dan gagal informatif.
-   [ ] POS menampilkan stok layak jual dan mencegah kuantitas berlebih.
-   [ ] Batch kedaluwarsa tidak dapat dipilih untuk penjualan.

### Responsivitas dan aksesibilitas

-   [ ] Layout diuji pada desktop, tablet, dan mobile.
-   [ ] Tabel tidak merusak lebar halaman.
-   [ ] Navigasi keyboard dan focus state tersedia.
-   [ ] Status tidak hanya dibedakan dengan warna.
-   [ ] Label input dan kontras teks memadai.

------------------------------------------------------------------------

## 14. Catatan Keputusan yang Belum Final

Sebelum desain final dan implementasi, kelompok perlu menyepakati
hal-hal yang masih terbuka di PRD:

1.  Periode peringatan kedaluwarsa (usulan awal 7 hari).
2.  Apakah transaksi berhasil dapat dibatalkan dan bagaimana stok
    dikembalikan.
3.  Apakah pembayaran memerlukan status terpisah atau hanya metode
    pembayaran.
4.  Apakah kasir boleh melihat laporan.
5.  Apakah produk yang sudah digunakan dalam transaksi dinonaktifkan
    daripada dihapus.
6.  Apakah pelanggan umum menjadi pilihan default.

Keputusan tersebut dapat memengaruhi label status, tombol aksi, hak
akses, dan alur transaksi.

------------------------------------------------------------------------

## 15. Hasil Akhir yang Diharapkan

FreshStock UMKM harus memiliki tampilan dashboard yang segar dan
profesional, tetapi tetap berorientasi pada pekerjaan sehari-hari
pemilik usaha dan kasir. Pengguna harus dapat:

-   Mengetahui kondisi stok dan pendapatan dari dashboard.
-   Menemukan produk dan kategori dengan cepat.
-   Melihat stok per batch beserta tanggal kedaluwarsanya.
-   Mencatat penerimaan stok tanpa menimpa batch sebelumnya.
-   Melakukan transaksi tanpa memilih batch secara manual.
-   Memahami bahwa sistem menggunakan FEFO.
-   Melihat riwayat dan laporan dengan informasi yang konsisten.

**Acuan utama:** kebutuhan dan business rules pada PRD FreshStock UMKM
versi 1.0. Referensi gambar FreshCart menjadi acuan arah visual, bukan
acuan ruang lingkup fitur.
