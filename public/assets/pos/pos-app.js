// public/assets/pos/pos-app.js
import {
    getAllCatalogProducts,
    getPendingTransactions,
    recordOfflineTransaction,
    upsertCatalogProducts,
} from './pos-db.js';
import { closeCashierShift } from './pos-security.js';
import { runFullSync } from './pos-sync.js';

const formatRupiah = (amount) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(amount);

const initialSeedProducts = [
    { id: 1, sku: 'KOP-001', barcode: '8991001000012', name: 'Kopi Susu Aren 250ml', price: 18000, stock: 42 },
    { id: 2, sku: 'KOP-002', barcode: '8991001000029', name: 'Americano Dingin', price: 15000, stock: 30 },
    { id: 3, sku: 'ROT-001', barcode: '8991002000118', name: 'Croissant Butter', price: 22000, stock: 12 },
    { id: 4, sku: 'AIR-001', barcode: '8991003000559', name: 'Air Mineral 600ml', price: 5000, stock: 85 },
    { id: 5, sku: 'TEH-001', barcode: '8991004000211', name: 'Matcha Latte Dingin', price: 24000, stock: 19 },
    { id: 6, sku: 'SNK-001', barcode: '8991005000884', name: 'Kentang Goreng Truffle', price: 20000, stock: 25 },
];

const state = {
    products: [],
    searchQuery: '',
    cart: [],
    paidAmount: 0,
};

// Referensi DOM
const searchInput = document.getElementById('product-search');
const productGrid = document.getElementById('product-grid');
const cartItemsEl = document.getElementById('cart-items');
const summaryQtyEl = document.getElementById('summary-qty');
const summaryTotalEl = document.getElementById('summary-total');
const summaryChangeEl = document.getElementById('summary-change');
const paidInput = document.getElementById('paid-input');
const checkoutBtn = document.getElementById('checkout-btn');
const receiptEl = document.getElementById('thermal-receipt');
const networkBadgeEl = document.getElementById('network-badge');
const pendingBadgeEl = document.getElementById('pending-sync-badge');

const getAuthToken = () => sessionStorage.getItem('pos_api_token');

function getGrandTotal() {
    return state.cart.reduce((sum, item) => sum + item.qty * item.unit_price, 0);
}

function addToCart(productId) {
    const product = state.products.find((p) => p.id === productId);
    if (!product) return;

    const existing = state.cart.find((item) => item.product_id === productId);
    if (existing) {
        existing.qty += 1;
    } else {
        state.cart.push({
            product_id: product.id,
            sku: product.sku,
            name: product.name,
            unit_price: product.price,
            qty: 1,
        });
    }

    renderCart();
}

function updateCartQty(productId, delta) {
    const index = state.cart.findIndex((item) => item.product_id === productId);
    if (index === -1) return;

    const nextQty = state.cart[index].qty + delta;
    if (nextQty <= 0) {
        state.cart.splice(index, 1);
    } else {
        state.cart[index].qty = nextQty;
    }

    renderCart();
}

function renderCatalog() {
    const q = state.searchQuery.trim().toLowerCase();
    const filtered = state.products.filter(
        (p) =>
            !q ||
            p.name.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            (p.barcode && p.barcode.toLowerCase().includes(q))
    );

    const fragment = document.createDocumentFragment();
    for (const product of filtered) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'product-card';
        card.dataset.productId = String(product.id);

        const title = document.createElement('strong');
        title.textContent = product.name;

        const meta = document.createElement('small');
        meta.textContent = `${product.sku} • Stok: ${product.stock}`;

        const price = document.createElement('span');
        price.className = 'price-tag';
        price.textContent = formatRupiah(product.price);

        card.append(title, meta, price);
        fragment.appendChild(card);
    }

    productGrid.replaceChildren(fragment);
}

function renderCart() {
    if (state.cart.length === 0) {
        const emptyEl = document.createElement('li');
        emptyEl.className = 'cart-empty';
        emptyEl.textContent = 'Belum ada barang dipilih. Klik produk atau scan barcode.';
        cartItemsEl.replaceChildren(emptyEl);
        updateSummary();
        return;
    }

    const fragment = document.createDocumentFragment();

    for (const item of state.cart) {
        const li = document.createElement('li');
        li.className = 'cart-row';
        li.dataset.productId = String(item.product_id);

        const info = document.createElement('div');
        const nameEl = document.createElement('strong');
        nameEl.textContent = item.name;
        const subEl = document.createElement('small');
        subEl.textContent = `${formatRupiah(item.unit_price)} × ${item.qty}`;
        info.append(nameEl, subEl);

        const controls = document.createElement('div');
        controls.className = 'qty-controls';

        const decBtn = document.createElement('button');
        decBtn.type = 'button';
        decBtn.dataset.action = 'dec';
        decBtn.textContent = '-';

        const qtySpan = document.createElement('span');
        qtySpan.textContent = String(item.qty);

        const incBtn = document.createElement('button');
        incBtn.type = 'button';
        incBtn.dataset.action = 'inc';
        incBtn.textContent = '+';

        controls.append(decBtn, qtySpan, incBtn);
        li.append(info, controls);
        fragment.appendChild(li);
    }

    cartItemsEl.replaceChildren(fragment);
    updateSummary();
}

function updateSummary() {
    const totalQty = state.cart.reduce((sum, item) => sum + item.qty, 0);
    const grandTotal = getGrandTotal();
    const change = Math.max(0, state.paidAmount - grandTotal);

    summaryQtyEl.textContent = String(totalQty);
    summaryTotalEl.textContent = formatRupiah(grandTotal);
    summaryChangeEl.textContent = formatRupiah(change);

    checkoutBtn.disabled = state.cart.length === 0 || state.paidAmount < grandTotal;
}

async function refreshPendingBadge() {
    const pendingList = await getPendingTransactions();
    if (!pendingBadgeEl) return;

    pendingBadgeEl.textContent = `Antrean Sync: ${pendingList.length}`;
    pendingBadgeEl.classList.toggle('has-pending', pendingList.length > 0);
}

function updateNetworkBadge(status = 'idle') {
    if (!networkBadgeEl) return;

    if (!navigator.onLine) {
        networkBadgeEl.textContent = 'OFFLINE';
        networkBadgeEl.className = 'badge badge-offline';
    } else if (status === 'syncing') {
        networkBadgeEl.textContent = 'MENYINKRONKAN...';
        networkBadgeEl.className = 'badge badge-syncing';
    } else {
        networkBadgeEl.textContent = 'ONLINE';
        networkBadgeEl.className = 'badge badge-online';
    }
}

function triggerBackgroundSync() {
    updateNetworkBadge();

    runFullSync({
        apiToken: getAuthToken(),
        onStatusChange: (status, info) => {
            updateNetworkBadge(status);
            if (info?.conflictCount > 0) {
                console.warn(`${info.conflictCount} transaksi memiliki selisih stok untuk ditinjau admin.`);
            }
        },
        onDataUpdated: async () => {
            state.products = await getAllCatalogProducts();
            renderCatalog();
            await refreshPendingBadge();
        },
    });
}

// Pencarian instan & deteksi Enter dari Barcode Scanner
searchInput.addEventListener('input', () => {
    state.searchQuery = searchInput.value;
    renderCatalog();
});

searchInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();

    const code = searchInput.value.trim().toLowerCase();
    if (!code) return;

    const exactMatch = state.products.find(
        (p) => p.sku.toLowerCase() === code || (p.barcode && p.barcode.toLowerCase() === code)
    );

    if (exactMatch) {
        addToCart(exactMatch.id);
        searchInput.value = '';
        state.searchQuery = '';
        renderCatalog();
    }
});

// Event Delegation pada Katalog & Keranjang
productGrid.addEventListener('click', (event) => {
    const card = event.target.closest('[data-product-id]');
    if (!card) return;
    addToCart(Number(card.dataset.productId));
});

cartItemsEl.addEventListener('click', (event) => {
    const row = event.target.closest('[data-product-id]');
    const btn = event.target.closest('[data-action]');
    if (!row || !btn) return;

    const productId = Number(row.dataset.productId);
    updateCartQty(productId, btn.dataset.action === 'inc' ? 1 : -1);
});

paidInput.addEventListener('input', () => {
    state.paidAmount = Math.max(0, Number(paidInput.value) || 0);
    updateSummary();
});

document.querySelector('.quick-cash').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-cash]');
    if (!btn) return;

    const val = btn.dataset.cash === 'exact' ? getGrandTotal() : Number(btn.dataset.cash);
    state.paidAmount = val;
    paidInput.value = String(val);
    updateSummary();
});

document.addEventListener('keydown', (event) => {
    if (event.key === 'F2') {
        event.preventDefault();
        searchInput.focus();
        searchInput.select();
    } else if (event.key === 'F8') {
        event.preventDefault();
        paidInput.focus();
        paidInput.select();
    } else if (event.ctrlKey && event.key === 'Enter' && !checkoutBtn.disabled) {
        event.preventDefault();
        completeCheckout();
    }
});

async function completeCheckout() {
    const grandTotal = getGrandTotal();
    if (state.cart.length === 0 || state.paidAmount < grandTotal) return;

    const transactionPayload = {
        client_uuid: crypto.randomUUID(),
        receipt_number: `INV-${Date.now()}`,
        payment_method: 'cash',
        transacted_at: new Date().toISOString(),
        items: state.cart.map((item) => ({
            product_id: item.product_id,
            name: item.name,
            qty: item.qty,
            unit_price: item.unit_price,
        })),
        grand_total: grandTotal,
        paid_amount: state.paidAmount,
        change_amount: state.paidAmount - grandTotal,
    };

    // 1. Simpan ke Outbox IndexedDB & kurangi stok lokal
    await recordOfflineTransaction(transactionPayload);

    // 2. Cetak struk termal 58mm
    renderReceiptAndPrint({
        ...transactionPayload,
        transacted_at: new Date().toLocaleString('id-ID'),
    });

    // 3. Perbarui UI lokal
    state.products = await getAllCatalogProducts();
    state.cart = [];
    state.paidAmount = 0;
    paidInput.value = '';

    renderCatalog();
    renderCart();
    await refreshPendingBadge();
    searchInput.focus();

    // 4. Segera coba kirim ke server jika internet tersedia
    triggerBackgroundSync();
}

function renderReceiptAndPrint(trx) {
    const rowsHtml = trx.items
        .map(
            (item) => `
      <div class="r-item">
        <div>${item.name}</div>
        <div class="r-line">
          <span>${item.qty} x ${item.unit_price.toLocaleString('id-ID')}</span>
          <span>${(item.qty * item.unit_price).toLocaleString('id-ID')}</span>
        </div>
      </div>`
        )
        .join('');

    receiptEl.innerHTML = `
    <div class="r-center">
      <strong>TOKO KOPI &amp; RITEL MANDIRI</strong><br>
      <small>No: ${trx.receipt_number}</small><br>
      <small>${trx.transacted_at}</small>
    </div>
    <hr>
    ${rowsHtml}
    <hr>
    <div class="r-line"><strong>TOTAL</strong><strong>Rp ${trx.grand_total.toLocaleString('id-ID')}</strong></div>
    <div class="r-line"><span>TUNAI</span><span>Rp ${trx.paid_amount.toLocaleString('id-ID')}</span></div>
    <div class="r-line"><span>KEMBALI</span><span>Rp ${trx.change_amount.toLocaleString('id-ID')}</span></div>
    <hr>
    <div class="r-center"><small>Terima kasih atas kunjungan Anda</small></div>
  `;

    window.print();
}

checkoutBtn.addEventListener('click', completeCheckout);

document.getElementById('clear-cart-btn').addEventListener('click', () => {
    state.cart = [];
    renderCart();
});

document.getElementById('manual-sync-btn')?.addEventListener('click', triggerBackgroundSync);

document.getElementById('close-shift-btn')?.addEventListener('click', async () => {
    const token = getAuthToken();
    if (!token) {
        alert('Sesi token tidak ditemukan. Silakan login ulang.');
        return;
    }

    try {
        await closeCashierShift({
            apiToken: token,
            onProgress: (msg) => console.info('[Shift Closing]', msg),
        });
        alert('Shift berhasil ditutup dan seluruh data lokal perangkat telah dibersihkan.');
        window.location.href = '/pos/login';
    } catch (error) {
        alert(error.message);
    }
});

// Pemicu Sinkronisasi Jaringan
window.addEventListener('online', triggerBackgroundSync);
window.addEventListener('offline', () => updateNetworkBadge());

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && navigator.onLine) {
        triggerBackgroundSync();
    }
});

setInterval(triggerBackgroundSync, 30_000);

// Registrasi Service Worker PWA
if ('serviceWorker' in navigator) {
    window.addEventListener('load', async () => {
        try {
            const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });

            registration.addEventListener('updatefound', () => {
                const newWorker = registration.installing;
                if (!newWorker) return;

                newWorker.addEventListener('statechange', () => {
                    if (
                        newWorker.state === 'installed' &&
                        navigator.serviceWorker.controller &&
                        state.cart.length === 0
                    ) {
                        window.location.reload();
                    }
                });
            });
        } catch (err) {
            console.error('Registrasi Service Worker gagal:', err);
        }
    });
}

// Inisialisasi Awal Terminal Kasir
async function bootstrapPosTerminal() {
    updateNetworkBadge();
    await navigator.storage?.persist?.();

    let products = await getAllCatalogProducts();
    if (products.length === 0 && !getAuthToken()) {
        await upsertCatalogProducts(initialSeedProducts);
        products = await getAllCatalogProducts();
    }

    state.products = products;
    renderCatalog();
    renderCart();
    await refreshPendingBadge();

    triggerBackgroundSync();
}

bootstrapPosTerminal();
