# DATABASE SCHEMA

## FreshStock UMKM

**Versi:** 1.0\
**Tanggal:** 27 November 2026\
**Status:** Draft rancangan basis data\
**Database:** PostgreSQL\
**Acuan:** Product Requirements Document (PRD) FreshStock UMKM versi 1.0

------------------------------------------------------------------------

## 1. Tujuan Dokumen

Dokumen ini menjelaskan rancangan skema basis data untuk aplikasi
FreshStock UMKM. Skema dirancang berdasarkan kebutuhan pada PRD,
khususnya pengelolaan kategori, produk, pelanggan, stok berdasarkan
batch, transaksi penjualan, dan detail penggunaan batch.

Rancangan ini menjadi acuan untuk: - Pembuatan Entity Relationship
Diagram (ERD). - Pembuatan tabel dan relasi pada PostgreSQL. - Penerapan
primary key, foreign key, dan constraint. - Implementasi proses stok
masuk dan transaksi penjualan. - Pengujian validasi serta integritas
data.

## 2. Prinsip Perancangan

1.  Database menggunakan model relasional PostgreSQL.
2.  Rancangan inti terdiri dari enam tabel sesuai PRD.
3.  Setiap tabel memiliki primary key.
4.  Relasi antartabel menggunakan foreign key.
5.  Nilai penting divalidasi melalui `NOT NULL`, `UNIQUE`, dan `CHECK`.
6.  Stok disimpan per batch, bukan sebagai angka stok terpisah yang
    diedit secara manual pada tabel produk.
7.  Jumlah stok layak jual dihitung dari penjumlahan `stok_tersisa`
    batch yang belum kedaluwarsa.
8.  Harga pada detail transaksi disimpan sebagai harga saat transaksi
    agar riwayat penjualan tidak berubah ketika harga produk diperbarui.
9.  Pengurangan stok dan penyimpanan transaksi harus dilakukan secara
    atomik melalui transaksi database.

## 3. Daftar Tabel

  ------------------------------------------------------------------------
                           No. Nama tabel            Fungsi
  ---------------------------- --------------------- ---------------------
                             1 `kategori`            Menyimpan kategori
                                                     produk UMKM.

                             2 `produk`              Menyimpan informasi
                                                     produk yang dijual.

                             3 `pelanggan`           Menyimpan informasi
                                                     pelanggan, jika
                                                     tersedia.

                             4 `transaksi`           Menyimpan data
                                                     utama/header
                                                     penjualan.

                             5 `batch_stok`          Menyimpan penerimaan
                                                     dan sisa stok setiap
                                                     batch produk.

                             6 `detail_transaksi`    Menyimpan jumlah,
                                                     harga, subtotal, dan
                                                     batch yang digunakan
                                                     dalam penjualan.
  ------------------------------------------------------------------------

## 4. Relasi Antartabel

Relasi utama yang digunakan:

  --------------------------------------------------------------------------
  Tabel asal        Tabel tujuan         Kardinalitas      Keterangan
  ----------------- -------------------- ----------------- -----------------
  `kategori`        `produk`             1 : N             Satu kategori
                                                           dapat memiliki
                                                           banyak produk.

  `produk`          `batch_stok`         1 : N             Satu produk dapat
                                                           memiliki banyak
                                                           batch stok.

  `pelanggan`       `transaksi`          1 : N             Satu pelanggan
                                                           dapat memiliki
                                                           banyak transaksi.

  `transaksi`       `detail_transaksi`   1 : N             Satu transaksi
                                                           memiliki satu
                                                           atau lebih
                                                           detail.

  `batch_stok`      `detail_transaksi`   1 : N             Satu batch dapat
                                                           digunakan pada
                                                           banyak detail
                                                           transaksi.
  --------------------------------------------------------------------------

### 4.1 Gambaran Relasi

``` mermaid
erDiagram
    KATEGORI ||--o{ PRODUK : memiliki
    PRODUK ||--o{ BATCH_STOK : memiliki
    PELANGGAN o|--o{ TRANSAKSI : melakukan
    TRANSAKSI ||--|{ DETAIL_TRANSAKSI : memiliki
    BATCH_STOK ||--o{ DETAIL_TRANSAKSI : digunakan

    KATEGORI {
        bigint id_kategori PK
        varchar nama_kategori UK
        text deskripsi
    }

    PRODUK {
        bigint id_produk PK
        bigint id_kategori FK
        varchar nama_produk
        text deskripsi
        numeric harga_jual
        varchar satuan
        integer stok_minimum
    }

    PELANGGAN {
        bigint id_pelanggan PK
        varchar nama_pelanggan
        varchar no_hp
        text alamat
    }

    TRANSAKSI {
        bigint id_transaksi PK
        bigint id_pelanggan FK
        timestamptz tanggal_transaksi
        numeric total_harga
        varchar metode_pembayaran
        varchar status
    }

    BATCH_STOK {
        bigint id_batch PK
        bigint id_produk FK
        integer jumlah_masuk
        integer stok_tersisa
        date tanggal_masuk
        date tanggal_kedaluwarsa
    }

    DETAIL_TRANSAKSI {
        bigint id_detail PK
        bigint id_transaksi FK
        bigint id_batch FK
        integer jumlah
        numeric harga_satuan
        numeric subtotal
    }
```

Keterangan: - Garis `1 : N` menunjukkan satu data pada tabel induk dapat
berhubungan dengan banyak data pada tabel anak. - `id_pelanggan` pada
transaksi bersifat opsional karena PRD memperbolehkan transaksi
pelanggan umum. - `detail_transaksi` mengacu pada `batch_stok`, sehingga
produk yang dijual dapat diketahui melalui relasi batch ke produk. -
Satu produk dapat menggunakan beberapa batch dalam satu transaksi
apabila stok pada batch pertama tidak mencukupi.

## 5. Struktur Tabel dan Atribut

### 5.1 Tabel `kategori`

Menyimpan kelompok atau kategori produk.

  ---------------------------------------------------------------------------------------------
  Atribut           Tipe data                               Constraint        Keterangan
  ----------------- --------------------------------------- ----------------- -----------------
  `id_kategori`     `BIGINT GENERATED ALWAYS AS IDENTITY`   PK                ID unik kategori.

  `nama_kategori`   `VARCHAR(100)`                          NOT NULL, UNIQUE  Nama kategori.

  `deskripsi`       `TEXT`                                  NULL              Keterangan
                                                                              kategori.
  ---------------------------------------------------------------------------------------------

**Aturan:** - Nama kategori wajib diisi. - Nama kategori tidak boleh
duplikat. - Kategori yang masih digunakan produk tidak boleh dihapus.

### 5.2 Tabel `produk`

Menyimpan informasi produk yang dikelola dan dijual.

  -----------------------------------------------------------------------------------------------------
  Atribut           Tipe data                               Constraint        Keterangan
  ----------------- --------------------------------------- ----------------- -------------------------
  `id_produk`       `BIGINT GENERATED ALWAYS AS IDENTITY`   PK                ID unik produk.

  `id_kategori`     `BIGINT`                                NOT NULL, FK      Referensi ke
                                                                              `kategori.id_kategori`.

  `nama_produk`     `VARCHAR(150)`                          NOT NULL          Nama produk.

  `deskripsi`       `TEXT`                                  NULL              Deskripsi produk.

  `harga_jual`      `NUMERIC(12,2)`                         NOT NULL, CHECK   Harga jual produk.
                                                            \> 0              

  `satuan`          `VARCHAR(30)`                           NOT NULL          Satuan produk, misalnya
                                                                              pcs, botol, atau kg.

  `stok_minimum`    `INTEGER`                               NOT NULL, DEFAULT Batas minimum stok.
                                                            0, CHECK \>= 0    
  -----------------------------------------------------------------------------------------------------

**Aturan:** - Setiap produk harus terhubung dengan satu kategori yang
valid. - Nama produk wajib diisi. - Harga jual harus lebih besar dari
nol. - Stok minimum tidak boleh negatif. - Stok tersedia produk dihitung
dari tabel `batch_stok`, bukan disimpan sebagai kolom stok yang diubah
secara terpisah.

### 5.3 Tabel `pelanggan`

Menyimpan informasi pelanggan. Pengisian pelanggan pada transaksi
bersifat opsional.

  ----------------------------------------------------------------------------------------------
  Atribut            Tipe data                               Constraint        Keterangan
  ------------------ --------------------------------------- ----------------- -----------------
  `id_pelanggan`     `BIGINT GENERATED ALWAYS AS IDENTITY`   PK                ID unik
                                                                               pelanggan.

  `nama_pelanggan`   `VARCHAR(150)`                          NOT NULL          Nama pelanggan.

  `no_hp`            `VARCHAR(20)`                           NULL              Nomor telepon
                                                                               pelanggan.

  `alamat`           `TEXT`                                  NULL              Alamat pelanggan.
  ----------------------------------------------------------------------------------------------

**Aturan:** - Nama pelanggan wajib diisi jika data pelanggan dibuat. -
Nomor telepon dan alamat boleh kosong. - Transaksi dapat dibuat tanpa
memilih pelanggan.

### 5.4 Tabel `transaksi`

Menyimpan informasi utama setiap transaksi penjualan.

  ---------------------------------------------------------------------------------------------------
  Atribut               Tipe data                               Constraint          Keterangan
  --------------------- --------------------------------------- ------------------- -----------------
  `id_transaksi`        `BIGINT GENERATED ALWAYS AS IDENTITY`   PK                  ID unik
                                                                                    transaksi.

  `id_pelanggan`        `BIGINT`                                FK, NULL            Referensi
                                                                                    pelanggan; kosong
                                                                                    untuk pelanggan
                                                                                    umum.

  `tanggal_transaksi`   `TIMESTAMPTZ`                           NOT NULL, DEFAULT   Waktu transaksi.
                                                                CURRENT_TIMESTAMP   

  `total_harga`         `NUMERIC(14,2)`                         NOT NULL, CHECK \>= Total seluruh
                                                                0                   subtotal detail.

  `metode_pembayaran`   `VARCHAR(30)`                           NOT NULL            Metode pembayaran
                                                                                    yang digunakan.

  `status`              `VARCHAR(20)`                           NOT NULL            Status transaksi.
  ---------------------------------------------------------------------------------------------------

**Aturan:** - Transaksi yang berhasil harus memiliki minimal satu detail
transaksi. - Total transaksi harus sama dengan penjumlahan subtotal
seluruh detail. - Status transaksi harus jelas agar transaksi yang
dibatalkan tidak dihitung sebagai penjualan berhasil. - Nilai status dan
metode pembayaran perlu menggunakan daftar pilihan yang konsisten pada
aplikasi. - PRD belum menetapkan daftar nilai final untuk status dan
metode pembayaran. Karena itu, daftar tersebut tidak dikunci dengan
`CHECK` pada rancangan awal ini.

### 5.5 Tabel `batch_stok`

Menyimpan setiap penerimaan stok berdasarkan batch. Satu produk dapat
memiliki beberapa batch dengan tanggal kedaluwarsa berbeda.

  -------------------------------------------------------------------------------------------------------
  Atribut                 Tipe data                               Constraint        Keterangan
  ----------------------- --------------------------------------- ----------------- ---------------------
  `id_batch`              `BIGINT GENERATED ALWAYS AS IDENTITY`   PK                ID unik batch.

  `id_produk`             `BIGINT`                                NOT NULL, FK      Referensi ke
                                                                                    `produk.id_produk`.

  `jumlah_masuk`          `INTEGER`                               NOT NULL, CHECK   Jumlah stok saat
                                                                  \> 0              diterima.

  `stok_tersisa`          `INTEGER`                               NOT NULL, CHECK   Stok yang belum
                                                                  \>= 0 dan \<=     digunakan.
                                                                  jumlah_masuk      

  `tanggal_masuk`         `DATE`                                  NOT NULL          Tanggal stok
                                                                                    diterima.

  `tanggal_kedaluwarsa`   `DATE`                                  NOT NULL          Tanggal kedaluwarsa
                                                                                    batch.
  -------------------------------------------------------------------------------------------------------

**Aturan:** - Setiap batch harus terhubung dengan satu produk. - Jumlah
masuk harus lebih besar dari nol. - Stok tersisa tidak boleh negatif
atau melebihi jumlah masuk. - Tanggal kedaluwarsa tidak boleh lebih awal
dari tanggal masuk. - Batch yang sudah kedaluwarsa tidak boleh digunakan
untuk penjualan. - Pengurangan `stok_tersisa` dilakukan ketika transaksi
penjualan berhasil disimpan.

### 5.6 Tabel `detail_transaksi`

Menyimpan rincian produk/batch yang digunakan dalam suatu transaksi.

  -------------------------------------------------------------------------------------------------------
  Atribut           Tipe data                               Constraint        Keterangan
  ----------------- --------------------------------------- ----------------- ---------------------------
  `id_detail`       `BIGINT GENERATED ALWAYS AS IDENTITY`   PK                ID unik detail transaksi.

  `id_transaksi`    `BIGINT`                                NOT NULL, FK      Referensi ke
                                                                              `transaksi.id_transaksi`.

  `id_batch`        `BIGINT`                                NOT NULL, FK      Referensi ke
                                                                              `batch_stok.id_batch`.

  `jumlah`          `INTEGER`                               NOT NULL, CHECK   Jumlah unit yang dijual
                                                            \> 0              dari batch tersebut.

  `harga_satuan`    `NUMERIC(12,2)`                         NOT NULL, CHECK   Harga produk saat transaksi
                                                            \> 0              dilakukan.

  `subtotal`        `NUMERIC(14,2)`                         NOT NULL, CHECK   Hasil perkalian jumlah dan
                                                            \>= 0             harga satuan.
  -------------------------------------------------------------------------------------------------------

**Aturan:** - Setiap detail harus terhubung dengan satu transaksi dan
satu batch. - Jumlah penjualan harus lebih besar dari nol. - Jumlah yang
dijual tidak boleh melebihi stok layak jual batch. - `harga_satuan`
menyimpan harga saat transaksi, bukan mengambil harga terbaru setiap
kali riwayat ditampilkan. - `subtotal` dihitung dengan rumus
`jumlah × harga_satuan`. - Jika satu produk diambil dari dua batch,
sistem menyimpan dua baris detail yang mengacu pada batch masing-masing.

## 6. Rancangan SQL PostgreSQL

SQL berikut merupakan implementasi awal dari enam tabel inti. Jalankan
pada database PostgreSQL yang telah dibuat.

``` sql
-- 1. Tabel kategori
CREATE TABLE kategori (
    id_kategori BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nama_kategori VARCHAR(100) NOT NULL UNIQUE,
    deskripsi TEXT
);

-- 2. Tabel produk
CREATE TABLE produk (
    id_produk BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_kategori BIGINT NOT NULL,
    nama_produk VARCHAR(150) NOT NULL,
    deskripsi TEXT,
    harga_jual NUMERIC(12, 2) NOT NULL,
    satuan VARCHAR(30) NOT NULL,
    stok_minimum INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT fk_produk_kategori
        FOREIGN KEY (id_kategori)
        REFERENCES kategori(id_kategori)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_produk_harga
        CHECK (harga_jual > 0),

    CONSTRAINT chk_produk_stok_minimum
        CHECK (stok_minimum >= 0)
);

-- 3. Tabel pelanggan
CREATE TABLE pelanggan (
    id_pelanggan BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nama_pelanggan VARCHAR(150) NOT NULL,
    no_hp VARCHAR(20),
    alamat TEXT
);

-- 4. Tabel transaksi
CREATE TABLE transaksi (
    id_transaksi BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_pelanggan BIGINT,
    tanggal_transaksi TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    total_harga NUMERIC(14, 2) NOT NULL DEFAULT 0,
    metode_pembayaran VARCHAR(30) NOT NULL,
    status VARCHAR(20) NOT NULL,

    CONSTRAINT fk_transaksi_pelanggan
        FOREIGN KEY (id_pelanggan)
        REFERENCES pelanggan(id_pelanggan)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_transaksi_total
        CHECK (total_harga >= 0)
);

-- 5. Tabel batch_stok
CREATE TABLE batch_stok (
    id_batch BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_produk BIGINT NOT NULL,
    jumlah_masuk INTEGER NOT NULL,
    stok_tersisa INTEGER NOT NULL,
    tanggal_masuk DATE NOT NULL,
    tanggal_kedaluwarsa DATE NOT NULL,

    CONSTRAINT fk_batch_produk
        FOREIGN KEY (id_produk)
        REFERENCES produk(id_produk)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_batch_jumlah_masuk
        CHECK (jumlah_masuk > 0),

    CONSTRAINT chk_batch_stok_tersisa
        CHECK (
            stok_tersisa >= 0
            AND stok_tersisa <= jumlah_masuk
        ),

    CONSTRAINT chk_batch_tanggal
        CHECK (tanggal_kedaluwarsa >= tanggal_masuk)
);

-- 6. Tabel detail_transaksi
CREATE TABLE detail_transaksi (
    id_detail BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    id_transaksi BIGINT NOT NULL,
    id_batch BIGINT NOT NULL,
    jumlah INTEGER NOT NULL,
    harga_satuan NUMERIC(12, 2) NOT NULL,
    subtotal NUMERIC(14, 2) NOT NULL,

    CONSTRAINT fk_detail_transaksi
        FOREIGN KEY (id_transaksi)
        REFERENCES transaksi(id_transaksi)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_detail_batch
        FOREIGN KEY (id_batch)
        REFERENCES batch_stok(id_batch)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_detail_jumlah
        CHECK (jumlah > 0),

    CONSTRAINT chk_detail_harga
        CHECK (harga_satuan > 0),

    CONSTRAINT chk_detail_subtotal
        CHECK (subtotal >= 0),

    CONSTRAINT uq_detail_transaksi_batch
        UNIQUE (id_transaksi, id_batch)
);
```

**Catatan implementasi SQL:** - `ON DELETE RESTRICT` digunakan agar data
master atau batch yang sudah menjadi bagian dari riwayat transaksi tidak
terhapus begitu saja. - `UNIQUE (id_transaksi, id_batch)` mencegah batch
yang sama tercatat berulang dalam satu transaksi. Jika alokasi dari
batch yang sama perlu dicatat dalam beberapa baris, constraint ini dapat
ditinjau kembali. - Constraint `CHECK` memvalidasi nilai dalam satu
baris. Aturan lintas tabel seperti total transaksi harus sama dengan
jumlah subtotal, stok batch harus mencukupi, dan transaksi berhasil
harus memiliki detail perlu dijaga melalui backend/API atau trigger
database. - Pembuatan transaksi harus menggunakan `BEGIN` dan `COMMIT`;
jika terjadi kegagalan, gunakan `ROLLBACK`.

## 7. Aturan Perhitungan Stok

Stok tersedia tidak disimpan sebagai kolom tambahan pada tabel `produk`.
Sistem menghitungnya dari batch yang belum kedaluwarsa.

### 7.1 Rumus stok layak jual

``` text
Stok layak jual produk =
SUM(stok_tersisa dari batch dengan tanggal_kedaluwarsa >= tanggal hari ini)
```

Contoh query:

``` sql
SELECT
    p.id_produk,
    p.nama_produk,
    COALESCE(
        SUM(bs.stok_tersisa) FILTER (
            WHERE bs.tanggal_kedaluwarsa >= CURRENT_DATE
        ),
        0
    ) AS stok_tersedia
FROM produk p
LEFT JOIN batch_stok bs
    ON bs.id_produk = p.id_produk
GROUP BY
    p.id_produk,
    p.nama_produk
ORDER BY p.nama_produk;
```

### 7.2 Menentukan stok menipis

Produk dikategorikan memiliki stok menipis apabila:

``` text
stok_tersedia <= stok_minimum
```

Perbandingan dilakukan terhadap stok layak jual, bukan seluruh stok
tersisa termasuk batch kedaluwarsa.

## 8. Aturan Alokasi FEFO

FEFO (*First Expired, First Out*) berarti batch dengan tanggal
kedaluwarsa paling dekat digunakan lebih dahulu, selama batch tersebut
belum kedaluwarsa dan masih memiliki stok.

Urutan alokasi: 1. Pilih batch untuk produk yang diminta. 2. Abaikan
batch dengan `stok_tersisa = 0`. 3. Abaikan batch dengan
`tanggal_kedaluwarsa < CURRENT_DATE`. 4. Urutkan berdasarkan
`tanggal_kedaluwarsa` paling awal. 5. Jika tanggal kedaluwarsa sama,
dahulukan `tanggal_masuk` paling awal. 6. Ambil stok dari batch pertama.
7. Jika belum mencukupi, lanjutkan ke batch berikutnya. 8. Simpan setiap
alokasi ke `detail_transaksi` dan kurangi stok batch dalam transaksi
database yang sama.

Contoh query untuk memperoleh urutan batch FEFO:

``` sql
SELECT
    id_batch,
    id_produk,
    stok_tersisa,
    tanggal_masuk,
    tanggal_kedaluwarsa
FROM batch_stok
WHERE id_produk = $1
  AND stok_tersisa > 0
  AND tanggal_kedaluwarsa >= CURRENT_DATE
ORDER BY
    tanggal_kedaluwarsa ASC,
    tanggal_masuk ASC,
    id_batch ASC
FOR UPDATE;
```

`FOR UPDATE` digunakan dalam transaksi database untuk mengunci baris
batch yang akan dialokasikan, sehingga proses penjualan yang berjalan
bersamaan tidak menggunakan stok yang sama secara tidak konsisten.
Implementasi tetap perlu memeriksa ulang jumlah stok sebelum melakukan
pengurangan.

## 9. Konsistensi Proses Transaksi

Penyimpanan transaksi, detail transaksi, dan pengurangan stok harus
dilakukan sebagai satu kesatuan.

Gambaran proses:

``` sql
BEGIN;

-- 1. Kunci dan periksa batch yang akan digunakan.
-- 2. Validasi stok layak jual dan alokasi FEFO.
-- 3. Simpan header transaksi.
-- 4. Simpan detail transaksi sesuai batch yang digunakan.
-- 5. Kurangi stok_tersisa pada setiap batch.
-- 6. Hitung dan simpan total_harga transaksi.

COMMIT;
```

Jika salah satu langkah gagal, seluruh proses harus dibatalkan:

``` sql
ROLLBACK;
```

Potongan di atas merupakan gambaran urutan, bukan prosedur transaksi
siap pakai. Implementasi final perlu dibuat di backend/API dan menangani
kesalahan pada setiap langkah.

## 10. Indeks yang Disarankan

Indeks membantu mempercepat pencarian dan operasi JOIN pada kolom yang
sering digunakan.

``` sql
CREATE INDEX idx_produk_kategori
    ON produk(id_kategori);

CREATE INDEX idx_batch_produk_fefo
    ON batch_stok(
        id_produk,
        tanggal_kedaluwarsa,
        tanggal_masuk
    )
    WHERE stok_tersisa > 0;

CREATE INDEX idx_transaksi_tanggal
    ON transaksi(tanggal_transaksi);

CREATE INDEX idx_transaksi_pelanggan
    ON transaksi(id_pelanggan);

CREATE INDEX idx_detail_transaksi_header
    ON detail_transaksi(id_transaksi);

CREATE INDEX idx_detail_batch
    ON detail_transaksi(id_batch);
```

Indeks tambahan perlu dievaluasi berdasarkan query yang benar-benar
digunakan. Efektivitasnya diuji menggunakan `EXPLAIN ANALYZE`, bukan
diasumsikan.

## 11. Pemetaan Kebutuhan PRD ke Skema

  -----------------------------------------------------------------------
  Kebutuhan PRD                       Tabel/kolom yang mendukung
  ----------------------------------- -----------------------------------
  FR-04 CRUD kategori                 `kategori`

  FR-05 CRUD produk                   `produk`, `kategori`

  FR-06 Pengelolaan pelanggan         `pelanggan`

  FR-07 dan FR-08 Pencatatan batch    `batch_stok`
  stok                                

  FR-09 Ringkasan stok                `produk`, `batch_stok`

  FR-10 Pemantauan kedaluwarsa        `batch_stok.tanggal_kedaluwarsa`

  FR-11 Pembuatan transaksi           `transaksi`, `detail_transaksi`

  FR-12 Detail penjualan              `detail_transaksi`, `batch_stok`

  FR-13 Alokasi FEFO                  `batch_stok`, `detail_transaksi`

  FR-14 Validasi stok                 `batch_stok.stok_tersisa`,
                                      `tanggal_kedaluwarsa`

  FR-15 Konsistensi transaksi         Transaksi database pada backend/API

  FR-16 Riwayat transaksi             `transaksi`, `detail_transaksi`

  FR-17 Laporan penjualan             `transaksi`, `detail_transaksi`

  FR-18 Produk terlaris               `produk`, `batch_stok`,
                                      `detail_transaksi`, `transaksi`
  -----------------------------------------------------------------------

## 12. Hal yang Belum Diputuskan

Beberapa keputusan pada PRD belum final sehingga tidak dikunci secara
berlebihan pada skema awal:

1.  **Tabel pengguna dan autentikasi.** PRD mewajibkan login dan
    pembagian peran Pemilik/Admin serta Kasir, tetapi enam tabel inti
    pada bagian kebutuhan data belum mencantumkan tabel pengguna. Jika
    autentikasi dikelola langsung oleh aplikasi, rancangan perlu
    menambahkan tabel `pengguna` yang menyimpan identitas login, hash
    password, dan peran. Jika menggunakan penyedia autentikasi
    eksternal, hubungan identitas pengguna perlu disesuaikan dengan
    penyedia tersebut.
2.  **Status transaksi.** Daftar nilai status final perlu ditetapkan,
    minimal membedakan transaksi berhasil dan dibatalkan.
3.  **Metode pembayaran.** Daftar metode pembayaran yang didukung perlu
    disepakati.
4.  **Pembatalan transaksi dan pengembalian stok.** Jika pembatalan
    diizinkan, mekanisme pengembalian stok harus ditetapkan agar stok
    tidak bertambah dua kali.
5.  **Periode peringatan kedaluwarsa.** PRD mengusulkan tujuh hari,
    tetapi nilai final perlu dikonfirmasi.
6.  **Kebijakan penghapusan data master.** Data yang sudah
    direferensikan sebaiknya dinonaktifkan atau dipertahankan, bukan
    dihapus secara fisik.

## 13. Catatan Pengembangan Berikutnya

Sebelum implementasi final: - Konfirmasi keputusan pada Bagian 12
bersama anggota kelompok. - Buat ERD final berdasarkan relasi pada
dokumen ini. - Uji seluruh constraint dengan data valid dan tidak
valid. - Implementasikan alokasi FEFO dan transaksi atomik pada
backend/API. - Siapkan query laporan penjualan, produk terlaris, stok
tersedia, dan batch kedaluwarsa. - Uji query menggunakan
`EXPLAIN ANALYZE` dan dokumentasikan hasil aktual.

------------------------------------------------------------------------

**Dokumen ini merupakan rancangan skema awal FreshStock UMKM.** Setiap
perubahan struktur tabel harus diselaraskan dengan PRD, ERD,
implementasi SQL, API, dan skenario pengujian.
