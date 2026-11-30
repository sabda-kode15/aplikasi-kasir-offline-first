// public/assets/pos/pos-db.js
const DB_NAME = 'pos_offline_db';
const DB_VERSION = 1;

let dbInstance = null;

/**
 * Membuka atau menginisialisasi skema IndexedDB pos_offline_db v1.
 * @returns {Promise<IDBDatabase>}
 */
export function openPosDatabase() {
    if (dbInstance) {
        return Promise.resolve(dbInstance);
    }

    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;

            // 1. Store Katalog Produk
            if (!db.objectStoreNames.contains('catalog_products')) {
                const productStore = db.createObjectStore('catalog_products', { keyPath: 'id' });
                productStore.createIndex('idx_sku', 'sku', { unique: true });
                productStore.createIndex('idx_barcode', 'barcode', { unique: false });
            }

            // 2. Store Outbox Transaksi Offline
            if (!db.objectStoreNames.contains('pending_transactions')) {
                const txStore = db.createObjectStore('pending_transactions', { keyPath: 'client_uuid' });
                txStore.createIndex('idx_sync_status', 'sync_status', { unique: false });
            }

            // 3. Store Metadata Sinkronisasi
            if (!db.objectStoreNames.contains('sync_meta')) {
                db.createObjectStore('sync_meta', { keyPath: 'key' });
            }
        };

        request.onsuccess = (event) => {
            dbInstance = event.target.result;

            dbInstance.onversionchange = () => {
                dbInstance.close();
                dbInstance = null;
            };

            resolve(dbInstance);
        };

        request.onerror = () => {
            reject(new Error(`Gagal membuka IndexedDB: ${request.error?.message}`));
        };
    });
}

/**
 * Menyimpan atau memperbarui batch produk ke dalam store catalog_products.
 * @param {Array<Object>} products
 * @param {string|null} serverTime
 */
export async function upsertCatalogProducts(products, serverTime = null) {
    const db = await openPosDatabase();

    return new Promise((resolve, reject) => {
        const stores = serverTime ? ['catalog_products', 'sync_meta'] : ['catalog_products'];
        const tx = db.transaction(stores, 'readwrite');
        const productStore = tx.objectStore('catalog_products');

        for (const item of products) {
            if (item.is_active === false) {
                productStore.delete(Number(item.id));
            } else {
                productStore.put({
                    id: Number(item.id),
                    sku: String(item.sku),
                    barcode: item.barcode ? String(item.barcode) : null,
                    name: String(item.name),
                    price: Number(item.price),
                    stock: Number(item.stock),
                    updated_at: item.updated_at || new Date().toISOString(),
                });
            }
        }

        if (serverTime) {
            tx.objectStore('sync_meta').put({
                key: 'last_catalog_sync',
                value: serverTime,
            });
        }

        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
    });
}

/**
 * Mengambil seluruh katalog produk lokal untuk dirender di layar kasir.
 * @returns {Promise<Array<Object>>}
 */
export async function getAllCatalogProducts() {
    const db = await openPosDatabase();

    return new Promise((resolve, reject) => {
        const tx = db.transaction('catalog_products', 'readonly');
        const request = tx.objectStore('catalog_products').getAll();

        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Mencari satu produk secara instan menggunakan indeks SKU atau Barcode.
 * @param {string} code
 * @returns {Promise<Object|null>}
 */
export async function findProductByCode(code) {
    const db = await openPosDatabase();
    const normalized = code.trim();

    return new Promise((resolve, reject) => {
        const tx = db.transaction('catalog_products', 'readonly');
        const store = tx.objectStore('catalog_products');

        const skuReq = store.index('idx_sku').get(normalized);
        skuReq.onsuccess = () => {
            if (skuReq.result) {
                resolve(skuReq.result);
                return;
            }

            const barcodeReq = store.index('idx_barcode').get(normalized);
            barcodeReq.onsuccess = () => resolve(barcodeReq.result || null);
            barcodeReq.onerror = () => reject(barcodeReq.error);
        };
        skuReq.onerror = () => reject(skuReq.error);
    });
}

/**
 * Menyimpan transaksi baru ke Outbox dan mengurangi stok lokal secara atomik.
 * @param {Object} transactionRecord
 */
export async function recordOfflineTransaction(transactionRecord) {
    const db = await openPosDatabase();

    return new Promise((resolve, reject) => {
        const tx = db.transaction(['pending_transactions', 'catalog_products'], 'readwrite');
        const outboxStore = tx.objectStore('pending_transactions');
        const productStore = tx.objectStore('catalog_products');

        // 1. Masukkan struk ke antrean Outbox
        outboxStore.add({
            ...transactionRecord,
            sync_status: 'pending',
            created_local_at: new Date().toISOString(),
        });

        // 2. Kurangi stok lokal masing-masing produk yang dibeli
        for (const item of transactionRecord.items) {
            const getReq = productStore.get(Number(item.product_id));
            getReq.onsuccess = () => {
                const product = getReq.result;
                if (product) {
                    product.stock = Number(product.stock) - Number(item.qty);
                    productStore.put(product);
                }
            };
        }

        tx.oncomplete = () => resolve(transactionRecord);
        tx.onerror = () => reject(tx.error);
    });
}

/**
 * Mengambil seluruh transaksi berstatus 'pending' untuk menghitung antrean & sinkronisasi.
 * @returns {Promise<Array<Object>>}
 */
export async function getPendingTransactions() {
    const db = await openPosDatabase();

    return new Promise((resolve, reject) => {
        const tx = db.transaction('pending_transactions', 'readonly');
        const index = tx.objectStore('pending_transactions').index('idx_sync_status');
        const request = index.getAll('pending');

        request.onsuccess = () => resolve(request.result || []);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Membaca nilai metadata dari store sync_meta (misalnya last_catalog_sync).
 * @param {string} key
 * @returns {Promise<any>}
 */
export async function getSyncMeta(key) {
    const db = await openPosDatabase();

    return new Promise((resolve, reject) => {
        const tx = db.transaction('sync_meta', 'readonly');
        const request = tx.objectStore('sync_meta').get(key);

        request.onsuccess = () => resolve(request.result?.value ?? null);
        request.onerror = () => reject(request.error);
    });
}

/**
 * Menghapus transaksi yang sudah terkonfirmasi diterima oleh server Laravel.
 * @param {Array<string>} clientUuids
 */
export async function removeSyncedTransactions(clientUuids) {
    if (!Array.isArray(clientUuids) || clientUuids.length === 0) return;

    const db = await openPosDatabase();

    return new Promise((resolve, reject) => {
        const tx = db.transaction('pending_transactions', 'readwrite');
        const store = tx.objectStore('pending_transactions');

        for (const uuid of clientUuids) {
            store.delete(uuid);
        }

        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
    });
}
