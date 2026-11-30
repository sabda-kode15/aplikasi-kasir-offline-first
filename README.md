# Aplikasi Kasir / Point of Sale (POS) Offline-First

Sistem Point of Sale (POS) ritel berkecepatan tinggi berbasis **Progressive Web App (PWA)** yang tetap dapat memproses transaksi penjualan dan mencetak struk termal secara normal meskipun koneksi internet terputus total. Dibangun menggunakan **Laravel 13 REST API** di sisi server dan **Vanilla JavaScript + IndexedDB + Service Worker** di sisi klien tanpa *framework* frontend tambahan.

## Peta Seri Tutorial & Struktur Kode

Repositori ini merupakan kode pendamping untuk seri tutorial 5 bagian **Membangun Aplikasi Kasir/POS Offline-First dengan Laravel API dan Vanilla JS PWA** di **[Kode Semesta](https://www.kode-semesta.com/series/membangun-aplikasi-kasirpos-offline-first-dengan-laravel-api-dan-vanilla-js-pwa)**:

| Bagian | Artikel Tutorial | Berkas Utama Terkait |
| :--- | :--- | :--- |
| **Part 1** | [Merancang Arsitektur Database & REST API Transaksi POS yang Idempoten di Laravel](https://www.kode-semesta.com/posts/merancang-arsitektur-database-rest-api-transaksi-pos-yang-idempoten-di-laravel) | `database/migrations/*_create_pos_core_tables.php`, `app/Actions/Pos/SyncPosTransactionsAction.php`, `app/Http/Controllers/Api/V1/` |
| **Part 2** | [Membangun Tampilan Layout Kasir Cepat & Manajemen Keranjang Belanja dengan Vanilla JS](https://www.kode-semesta.com/posts/membangun-tampilan-layout-kasir-cepat-manajemen-keranjang-belanja-dengan-vanilla-js) | `resources/views/pos/index.blade.php`, `public/assets/pos/pos.css`, `public/assets/pos/pos-app.js` |
| **Part 3** | [Menyimpan Katalog & Antrean Transaksi Offline Menggunakan IndexedDB Tanpa Library](https://www.kode-semesta.com/posts/menyimpan-katalog-antrean-transaksi-offline-menggunakan-indexeddb-tanpa-library) | `public/assets/pos/pos-db.js` |
| **Part 4** | [Sinkronisasi Otomatis & Penanganan Konflik Stok Saat Kasir Kembali Online](https://www.kode-semesta.com/posts/sinkronisasi-otomatis-penanganan-konflik-stok-saat-kasir-kembali-online) | `public/assets/pos/pos-sync.js`, `app/Actions/Pos/SyncPosTransactionsAction.php` |
| **Part 5** | [Instalasi PWA, Service Worker Cache-First, dan Keamanan Sesi Kasir di Perangkat](https://www.kode-semesta.com/posts/instalasi-pwa-service-worker-cache-first-dan-keamanan-sesi-kasir-di-perangkat) | `public/manifest.json`, `public/sw.js`, `public/assets/pos/pos-security.js` |

---

> 📖 **Baca Panduan Lengkap Langkah demi Langkah:**
> Ikuti pembahasan arsitektur dan penjelasan kode untuk repositori ini melalui seri tutorial di **[Kode Semesta — Membangun Aplikasi Kasir/POS Offline-First dengan Laravel API dan Vanilla JS PWA](https://www.kode-semesta.com/series/membangun-aplikasi-kasirpos-offline-first-dengan-laravel-api-dan-vanilla-js-pwa)**.

## Fitur Utama & Arsitektur Teknis

* **Transaksi Offline-First & Outbox Pattern:** Katalog produk dan antrean transaksi yang belum tersinkronisasi disimpan secara atomik di dalam **IndexedDB** (`pos_offline_db`) menggunakan transaksi `readwrite`.
* **Idempotent Batch Sync (`client_uuid`):** Setiap struk dibuat dengan identitas unik **UUID v4** di perangkat kasir sehingga pengiriman ulang akibat *timeout* jaringan tidak akan pernah menggandakan omzet maupun memotong stok dua kali di server.
* **Delta Sync Katalog (`?updated_since=`):** Terminal kasir hanya mengunduh produk yang mengalami perubahan harga, stok, atau status aktif sejak sinkronisasi terakhir.
* **Resolusi Konflik Stok Terkendali:** Menggunakan `DB::transaction()` dan `Product::lockForUpdate()` di Laravel. Jika dua kasir sama-sama menjual stok terakhir saat *offline*, transaksi tetap diterima agar laporan kas tetap cocok dan ditandai dengan bendera `has_stock_conflict` untuk audit opname.
* **Antarmuka Kasir Cepat & Cetak Termal 58mm:** Mendukung pemindai kode batang (*barcode scanner* mode HID), pintasan papan ketik (`F2`, `F8`, `Ctrl+Enter`), serta tata letak cetak khusus printer termal 58mm melalui CSS `@media print`.
* **Keamanan Lintas Shift (*Shift Closing & Wipe*):** Memastikan antrean transaksi *offline* terkirim 100% sebelum mencabut token Laravel Sanctum dan membersihkan seluruh data lokal perangkat.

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
- PHP >= 8.3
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

## Dokumentasi REST API Endpoint

Seluruh *endpoint* di bawah ini memerlukan header autentikasi **Laravel Sanctum** dan header `Accept: application/json`:

```http
Authorization: Bearer <SANCTUM_API_TOKEN>
Accept: application/json
Content-Type: application/json
```
**Ringkasan Endpoint**

| Metode | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/api/v1/pos/catalog` | Mengambil katalog produk aktif penuh atau perubahan sejak `updated_since` (*delta sync*) |
| `POST` | `/api/v1/pos/transactions/sync` | Mengirim *batch* transaksi *offline* (maksimal 100 struk) secara idempoten |
| `POST` | `/api/v1/auth/logout` | Mencabut token Sanctum terminal kasir saat prosedur **Tutup Shift** |

1. **Ambil Katalog Produk** (`GET /api/v1/pos/catalog`)
Digunakan untuk mengunduh katalog awal ke **IndexedDB** maupun menarik perubahan harga dan stok terbaru secara berkala.

* Query Parameter Opsional:
  * updated_since (ISO-8601 datetime) — Jika disertakan, server hanya mengembalikan produk dengan updated_at >= updated_since (termasuk produk dengan is_active: false agar dihapus dari penyimpanan lokal).
* **Contoh Request:**
``` HTTP 
GET /api/v1/pos/catalog?updated_since=2026-11-30T08:00:00%2B07:00
```
* **Contoh Response (200 OK):**
``` JSON 
{
  "server_time": "2026-11-30T10:15:00+07:00",
  "products": [
    {
      "id": 1,
      "sku": "KOP-001",
      "barcode": "8991001000012",
      "name": "Kopi Susu Aren 250ml",
      "price": 18000,
      "stock": 43,
      "is_active": true,
      "updated_at": "2026-11-30T09:42:10+07:00"
    }
  ]
} 
```

2. Sinkronisasi Batch Transaksi (`POST /api/v1/pos/transactions/sync`)
Mengirim antrean transaksi dari Outbox IndexedDB ke server. Setiap transaksi divalidasi secara atomik berdasarkan `client_uuid`.

* **Contoh Request Body:**
``` JSON 
{
  "transactions": [
    {
      "client_uuid": "9d8a4b2c-3f1e-4a7b-9c21-8812f0a11234",
      "receipt_number": "INV-1796008500123",
      "payment_method": "cash",
      "paid_amount": 50000,
      "transacted_at": "2026-11-30T10:12:30+07:00",
      "items": [
        {
          "product_id": 1,
          "qty": 2,
          "unit_price": 18000
        }
      ]
    }
  ]
} 
```

* Contoh Response (`200 OK`):
``` JSON 
{
  "synced_at": "2026-11-30T10:15:05+07:00",
  "results": [
    {
      "client_uuid": "9d8a4b2c-3f1e-4a7b-9c21-8812f0a11234",
      "status": "synced",
      "server_id": 148
    }
  ]
}
```

* Arti Kode `status` per Transaksi:
    * `synced` — Transaksi baru berhasil dicatat dan stok produk telah dikurangi.
    * `already_synced` — `client_uuid` sudah pernah diproses sebelumnya (duplikasi retry diabaikan dengan aman).
    * `conflict_flagged` — Transaksi tetap disimpan, tetapi stok produk di server menjadi minus (`has_stock_conflict = true`) karena terjual bersamaan saat offline.

```
<ElicitationsGroup message="Lengkapi proyek aplikasi-kasir Anda dengan fitur autentikasi atau dasbor admin:">
  <Elicitation label="Buat AuthController API & halaman login kasir (/pos/login)" query="Buatkan AuthController API untuk login POST /api/v1/auth/login dan logout POST /api/v1/auth/logout menggunakan Laravel Sanctum beserta tampilan halaman login kasir di /pos/login."/>
  <Elicitation label="Buat Filament Resource untuk pantau transaksi & konflik stok" query="Buatkan kode PosTransactionResource dan ProductResource untuk panel admin Filament di proyek aplikasi-kasir agar pemilik toko bisa memantau transaksi offline dan filter konflik stok."/>
  <Elicitation label="Tambahkan badge status & lisensi di bagian atas README.md" query="Buatkan baris badge Shields.io (Laravel 13, PHP 8.3+, Vanilla JS, PWA Offline-First, MIT License) untuk diletakkan di bagian paling atas README.md."/>
</ElicitationsGroup>
```

##  Pintasan Keyboard Kasir
| Tombol | Fungsi di Layar Kasir |
| :--- | :--- |
| `F2` | Fokus langsung ke kolom pencarian / pemindaian barcode |
| `Enter` *(di kolom cari)* | Menambahkan produk ke keranjang jika SKU/barcode cocok persis |
| `F8` | Fokus langsung ke kolom input nominal uang diterima |
| `Ctrl + Enter` | Menyelesaikan pembayaran dan membuka pratinjau cetak struk termal |

##  Lisensi
Proyek ini dirilis untuk keperluan pembelajaran dan pengembangan perangkat lunak di bawah lisensi [MIT](https://opensource.org/license/MIT).
