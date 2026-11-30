// public/assets/pos/pos-sync.js
import {
    getPendingTransactions,
    getSyncMeta,
    removeSyncedTransactions,
    upsertCatalogProducts,
} from './pos-db.js';

const API_BASE = '/api/v1/pos';
const BATCH_SIZE = 25;

let isSyncing = false;

async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        return await fetch(url, {
            ...options,
            signal: controller.signal,
        });
    } finally {
        clearTimeout(timer);
    }
}

/**
 * Mengirim antrean transaksi offline ke Laravel secara bertahap (maks. 25 struk per batch).
 * @param {string} apiToken
 */
export async function pushPendingTransactions(apiToken) {
    const pending = await getPendingTransactions();
    if (pending.length === 0) {
        return { syncedCount: 0, conflictCount: 0 };
    }

    let totalSynced = 0;
    let totalConflicts = 0;

    for (let i = 0; i < pending.length; i += BATCH_SIZE) {
        const chunk = pending.slice(i, i + BATCH_SIZE);

        const payload = {
            transactions: chunk.map((trx) => ({
                client_uuid: trx.client_uuid,
                receipt_number: trx.receipt_number,
                payment_method: trx.payment_method,
                paid_amount: trx.paid_amount,
                transacted_at: trx.transacted_at,
                items: trx.items.map((item) => ({
                    product_id: item.product_id,
                    qty: item.qty,
                    unit_price: item.unit_price,
                })),
            })),
        };

        const response = await fetchWithTimeout(`${API_BASE}/transactions/sync`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${apiToken}`,
                Accept: 'application/json',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(payload),
        });

        if (!response.ok) {
            throw new Error(`Server menolak sinkronisasi dengan HTTP ${response.status}`);
        }

        const data = await response.json();
        const confirmedUuids = [];

        for (const itemResult of data.results || []) {
            if (['synced', 'already_synced', 'conflict_flagged'].includes(itemResult.status)) {
                confirmedUuids.push(itemResult.client_uuid);
                totalSynced += 1;
            }
            if (itemResult.status === 'conflict_flagged') {
                totalConflicts += 1;
            }
        }

        await removeSyncedTransactions(confirmedUuids);
    }

    return { syncedCount: totalSynced, conflictCount: totalConflicts };
}

/**
 * Mengunduh perubahan produk terbaru sejak last_catalog_sync (Delta Sync).
 * @param {string} apiToken
 */
export async function pullCatalogDelta(apiToken) {
    const lastSync = await getSyncMeta('last_catalog_sync');
    const query = lastSync ? `?updated_since=${encodeURIComponent(lastSync)}` : '';

    const response = await fetchWithTimeout(`${API_BASE}/catalog${query}`, {
        method: 'GET',
        headers: {
            Authorization: `Bearer ${apiToken}`,
            Accept: 'application/json',
        },
    });

    if (!response.ok) {
        throw new Error(`Gagal menarik delta katalog: HTTP ${response.status}`);
    }

    const data = await response.json();
    await upsertCatalogProducts(data.products || [], data.server_time || null);

    return (data.products || []).length;
}

/**
 * Orkestrator utama: Push Outbox -> Pull Katalog -> Callback UI.
 */
export async function runFullSync({ apiToken, onStatusChange, onDataUpdated }) {
    if (isSyncing || !navigator.onLine || !apiToken) {
        return;
    }

    isSyncing = true;
    onStatusChange?.('syncing');

    try {
        const pushStats = await pushPendingTransactions(apiToken);
        const updatedProducts = await pullCatalogDelta(apiToken);

        if (pushStats.syncedCount > 0 || updatedProducts > 0) {
            await onDataUpdated?.(pushStats);
        }

        onStatusChange?.('idle', pushStats);
    } catch (error) {
        console.warn('Siklus sync tertunda, akan dicoba ulang:', error.message);
        onStatusChange?.('error', { message: error.message });
    } finally {
        isSyncing = false;
    }
}
