# Aplikasi Kasir / Point of Sale (POS) Offline-First

Sistem Point of Sale (POS) ritel berkecepatan tinggi berbasis **Progressive Web App (PWA)** yang tetap dapat memproses transaksi penjualan dan mencetak struk termal secara normal meskipun koneksi internet terputus total. Dibangun menggunakan **Laravel 13 REST API** di sisi server dan **Vanilla JavaScript + IndexedDB + Service Worker** di sisi klien tanpa *framework* frontend tambahan.

---

## Fitur Utama & Arsitektur Teknis

* **Transaksi Offline-First & Outbox Pattern:** Katalog produk dan antrean transaksi yang belum tersinkronisasi disimpan secara atomik di dalam **IndexedDB** (`pos_offline_db`) menggunakan transaksi `readwrite`.
* **Idempotent Batch Sync (`client_uuid`):** Setiap struk dibuat dengan identitas unik **UUID v4** di perangkat kasir sehingga pengiriman ulang akibat *timeout* jaringan tidak akan pernah menggandakan omzet maupun memotong stok dua kali di server.
* **Delta Sync Katalog (`?updated_since=`):** Terminal kasir hanya mengunduh produk yang mengalami perubahan harga, stok, atau status aktif sejak sinkronisasi terakhir.
* **Resolusi Konflik Stok Terkendali:** Menggunakan `DB::transaction()` dan `Product::lockForUpdate()` di Laravel. Jika dua kasir sama-sama menjual stok terakhir saat *offline*, transaksi tetap diterima agar laporan kas tetap cocok dan ditandai dengan bendera `has_stock_conflict` untuk audit opname.
* **Antarmuka Kasir Cepat & Cetak Termal 58mm:** Mendukung pemindai kode batang (*barcode scanner* mode HID), pintasan papan ketik (`F2`, `F8`, `Ctrl+Enter`), serta tata letak cetak khusus printer termal 58mm melalui CSS `@media print`.
* **Keamanan Lintas Shift (*Shift Closing & Wipe*):** Memastikan antrean transaksi *offline* terkirim 100% sebelum mencabut token Laravel Sanctum dan membersihkan seluruh data lokal perangkat.

---

## Peta Seri Tutorial & Struktur Kode

Repositori ini merupakan kode pendamping untuk seri tutorial 5 bagian **Membangun Aplikasi Kasir/POS Offline-First dengan Laravel API dan Vanilla JS PWA**:

| Bagian | Topik Pembahasan | Berkas Utama Terkait |
| :--- | :--- | :--- |
| **Part 1** | Arsitektur Database & REST API Transaksi POS yang Idempoten di Laravel | `database/migrations/*_create_pos_core_tables.php`, `app/Actions/Pos/SyncPosTransactionsAction.php`, `app/Http/Controllers/Api/V1/` |
| **Part 2** | Antarmuka Kasir Cepat & Manajemen Keranjang Belanja dengan Vanilla JS | `resources/views/pos/index.blade.php`, `public/assets/pos/pos.css`, `public/assets/pos/pos-app.js` |
| **Part 3** | Menyimpan Katalog & Antrean Transaksi Offline Menggunakan IndexedDB Tanpa Library | `public/assets/pos/pos-db.js` |
| **Part 4** | Sinkronisasi Otomatis & Penanganan Konflik Stok Saat Kasir Kembali Online | `public/assets/pos/pos-sync.js`, `app/Actions/Pos/SyncPosTransactionsAction.php` |
| **Part 5** | Instalasi PWA, Service Worker Cache-First, dan Keamanan Sesi Kasir di Perangkat | `public/manifest.json`, `public/sw.js`, `public/assets/pos/pos-security.js` |

---

## Struktur Direktori Proyek

```text
aplikasi-kasir/
├── app/
│   ├── Actions/Pos/
│   │   └── SyncPosTransactionsAction.php          # Pemrosesan batch transaksi idempoten & lock stok
│   ├── Http/
│   │   ├── Controllers/
│   │   │   ├── PosTerminalController.php          # Render antarmuka terminal kasir (/pos)
│   │   │   └── Api/V1/
│   │   │       ├── PosCatalogController.php       # Endpoint delta sync katalog produk
│   │   │       └── PosTransactionSyncController.php # Endpoint sinkronisasi transaksi
│   │   └── Requests/Api/V1/
│   │       └── SyncPosTransactionsRequest.php     # Validasi payload batch transaksi
│   └── Models/
│       ├── Product.php
│       ├── PosTransaction.php
│       └── PosTransactionItem.php
├── database/
│   ├── migrations/
│   │   └── 2026_11_26_000001_create_pos_core_tables.php
│   └── seeders/
│       └── DatabaseSeeder.php                     # Seeder akun kasir, token Sanctum & 15 produk
├── public/
│   ├── manifest.json                              # Konfigurasi instalasi PWA (standalone)
│   ├── sw.js                                      # Service Worker (Cache-First App Shell)
│   └── assets/pos/
│       ├── pos.css                                # Layout split-screen & @media print 58mm
│       ├── pos-app.js                             # Orkestrator UI, scanner & pintasan keyboard
│       ├── pos-db.js                              # Wrapper IndexedDB native berbasis Promise
│       ├── pos-sync.js                            # Mesin auto-sync & batching
│       └── pos-security.js                        # Prosedur Tutup Shift & pembersihan data lokal
├── resources/views/pos/
│   └── index.blade.php
└── routes/
    ├── api.php
    └── web.php
``` 
---

## Prasyarat & Panduan Instalasi Lokal
**Prasyarat Sistem**
- PHP >= 8.2
- Composer
- MySQL 8.0+ atau MariaDB 10.6+
- Browser modern berbasis Chromium (Google Chrome / Microsoft Edge) untuk dukungan penuh IndexedDB & Service Worker

**Langkah Instalasi**
1. **Clone repositori dan masuk ke direktori proyek:**
``` bash
git clone [https://github.com/USERNAME_ANDA/aplikasi-kasir.git](https://github.com/USERNAME_ANDA/aplikasi-kasir.git)
cd aplikasi-kasir
```
2. **Pasang dependensi PHP:**
``` bash
composer install
```
3. **Salin konfigurasi environment dan buat application key:**
``` bash
cp .env.example .env
php artisan key:generate 
```
4. **Konfigurasi koneksi database pada file .env:**
``` bash
   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=aplikasi_kasir
   DB_USERNAME=root
   DB_PASSWORD=
```
5. **Jalankan migrasi database dan seeder data uji coba:**
``` bash
php artisan migrate --seed 
```
Perintah db:seed akan membuat akun kasir (kasir@tokomandiri.test / password123), 15 produk ritel lengkap dengan SKU dan barcode, serta mencetak Sanctum API Token langsung di layar terminal.

6. **Jalankan server pengembangan lokal:**
``` bash 
php artisan serve 
```

## Cara Menguji Skenario Offline-First
1.  Buka `http://127.0.0.1:8000/pos` di browser.
2.  Buka **Chrome DevTools** (`F12`) $\rightarrow$ Console, lalu pasang token Sanctum hasil db:seed:
``` bash 
sessionStorage.setItem("pos_api_token", "TEMPEL_TOKEN_SANCTUM_ANDA_DI_SINI");
location.reload(); 
```
3.  Pindah ke tab **Network** di DevTools dan ubah profil jaringan menjadi **Offline**.
4.  Lakukan transaksi di layar kasir (klik produk atau ketik SKU seperti `KOP-001` lalu tekan `Enter`, isi uang tunai via `F8`, dan tekan `Ctrl + Enter` untuk mencetak struk).
5.  Periksa **tab Application** $\rightarrow$ **IndexedDB** $\rightarrow$ `pos_offline_db`: transaksi tersimpan di `pending_transactions` dan indikator topbar menunjukkan `Antrean Sync: 1`.
6.  Kembalikan profil jaringan ke **No throttling (Online)**. Mesin `pos-sync.js` otomatis mengirimkan transaksi ke server Laravel dan mengosongkan antrean lokal kembali menjadi `0`.

##  Pintasan Keyboard Kasir
| Tombol | Fungsi di Layar Kasir |
| :--- | :--- |
| `F2` | Fokus langsung ke kolom pencarian / pemindaian barcode |
| `Enter` *(di kolom cari)* | Menambahkan produk ke keranjang jika SKU/barcode cocok persis |
| `F8` | Fokus langsung ke kolom input nominal uang diterima |
| `Ctrl + Enter` | Menyelesaikan pembayaran dan membuka pratinjau cetak struk termal |

##  Lisensi
Proyek ini dirilis untuk keperluan pembelajaran dan pengembangan perangkat lunak di bawah lisensi [MIT](https://opensource.org/license/MIT).
