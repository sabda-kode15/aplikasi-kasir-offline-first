<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Terminal Kasir — POS Offline-First</title>
    <link rel="manifest" href="{{ asset('manifest.json') }}">
    <meta name="theme-color" content="#0f172a">
    <link rel="apple-touch-icon" href="{{ asset('assets/pos/icon-192.png') }}">
    <link rel="stylesheet" href="{{ asset('assets/pos/pos.css') }}">
</head>
<body>
<header class="pos-topbar">
    <div class="brand">
        <strong>KASIR UTAMA</strong>
        <span id="network-badge" class="badge badge-online">ONLINE</span>
        <span id="pending-sync-badge" class="badge badge-neutral">Antrean Sync: 0</span>
    </div>

    <div class="shortcut-hints">
        <span><kbd>F2</kbd> Cari / Scan</span>
        <span><kbd>F8</kbd> Bayar Tunai</span>
        <span><kbd>Ctrl+Enter</kbd> Cetak Struk</span>
        <button type="button" id="manual-sync-btn" class="btn-ghost" style="color:#e2e8f0;border-color:#475569;">
            Sync Sekarang
        </button>
        <button type="button" id="close-shift-btn" class="btn-ghost" style="color:#fca5a5;border-color:#ef4444;">
            Tutup Shift
        </button>
    </div>
</header>

<main class="pos-workspace">
    <!-- Panel Kiri: Pencarian & Katalog Produk -->
    <section class="catalog-pane" aria-label="Katalog Produk">
        <div class="search-bar">
            <input
                type="search"
                id="product-search"
                placeholder="Scan barcode atau ketik nama / SKU produk (F2)..."
                autocomplete="off"
                autofocus
            >
        </div>
        <div id="product-grid" class="product-grid" role="list"></div>
    </section>

    <!-- Panel Kanan: Keranjang & Kalkulator Pembayaran -->
    <aside class="cart-pane" aria-label="Keranjang Belanja">
        <div class="cart-header">
            <h2>Keranjang Aktif</h2>
            <button type="button" id="clear-cart-btn" class="btn-ghost">Kosongkan</button>
        </div>

        <ul id="cart-items" class="cart-items"></ul>

        <div class="checkout-box">
            <div class="summary-row">
                <span>Total Item</span>
                <strong id="summary-qty">0</strong>
            </div>
            <div class="summary-row total-row">
                <span>Total Tagihan</span>
                <strong id="summary-total">Rp 0</strong>
            </div>

            <label for="paid-input" class="input-label">Uang Diterima (F8)</label>
            <input type="number" id="paid-input" min="0" step="500" placeholder="0">

            <div class="quick-cash">
                <button type="button" data-cash="exact">Uang Pas</button>
                <button type="button" data-cash="20000">20.000</button>
                <button type="button" data-cash="50000">50.000</button>
                <button type="button" data-cash="100000">100.000</button>
            </div>

            <div class="summary-row change-row">
                <span>Kembalian</span>
                <strong id="summary-change">Rp 0</strong>
            </div>

            <button type="button" id="checkout-btn" class="btn-primary" disabled>
                Selesaikan &amp; Cetak Struk
            </button>
        </div>
    </aside>
</main>

<!-- Area Khusus Cetak Struk Termal (Tersembunyi di Layar Normal) -->
<section id="thermal-receipt" class="thermal-receipt" aria-hidden="true"></section>

<script type="module" src="{{ asset('assets/pos/pos-app.js') }}"></script>
</body>
</html>
