// public/assets/pos/pos-app.js
const formatRupiah = (amount) =>
    new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
    }).format(amount);

// Katalog contoh untuk pengujian Part 2 (akan diganti IndexedDB pada Part 3)
const sampleCatalog = [
    { id: 1, sku: 'KOP-001', barcode: '8991001000012', name: 'Kopi Susu Aren 250ml', price: 18000, stock: 42 },
    { id: 2, sku: 'KOP-002', barcode: '8991001000029', name: 'Americano Dingin', price: 15000, stock: 30 },
    { id: 3, sku: 'ROT-001', barcode: '8991002000118', name: 'Croissant Butter', price: 22000, stock: 12 },
    { id: 4, sku: 'AIR-001', barcode: '8991003000559', name: 'Air Mineral 600ml', price: 5000, stock: 85 },
    { id: 5, sku: 'TEH-001', barcode: '8991004000211', name: 'Matcha Latte Dingin', price: 24000, stock: 19 },
    { id: 6, sku: 'SNK-001', barcode: '8991005000884', name: 'Kentang Goreng Truffle', price: 20000, stock: 25 },
];

const state = {
    products: sampleCatalog,
    searchQuery: '',
    cart: [], // [{ product_id, sku, name, unit_price, qty }]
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

// Pintasan Keyboard Global Kasir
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

const generateUuid = () => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }

    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }

    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
};

function completeCheckout() {
    const grandTotal = getGrandTotal();
    if (state.cart.length === 0 || state.paidAmount < grandTotal) return;

    const receiptPayload = {
        client_uuid: generateUuid(),
        receipt_number: `INV-${Date.now()}`,
        transacted_at: new Date().toLocaleString('id-ID'),
        items: structuredClone(state.cart),
        grand_total: grandTotal,
        paid_amount: state.paidAmount,
        change_amount: state.paidAmount - grandTotal,
    };

    renderReceiptAndPrint(receiptPayload);

    // Reset keranjang untuk pelanggan berikutnya
    state.cart = [];
    state.paidAmount = 0;
    paidInput.value = '';
    renderCart();
    searchInput.focus();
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

renderCatalog();
renderCart();
