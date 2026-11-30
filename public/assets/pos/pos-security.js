// public/assets/pos/pos-security.js
import { getPendingTransactions, openPosDatabase } from './pos-db.js';
import { runFullSync } from './pos-sync.js';

/**
 * Menghapus seluruh isi Object Store lokal saat kasir mengakhiri shift.
 */
export async function wipeLocalPosData() {
    const db = await openPosDatabase();

    return new Promise((resolve, reject) => {
        const stores = ['catalog_products', 'pending_transactions', 'sync_meta'];
        const tx = db.transaction(stores, 'readwrite');

        for (const storeName of stores) {
            tx.objectStore(storeName).clear();
        }

        tx.oncomplete = () => {
            sessionStorage.removeItem('pos_api_token');
            sessionStorage.removeItem('pos_cashier_name');
            resolve(true);
        };
        tx.onerror = () => reject(tx.error);
    });
}

/**
 * Prosedur Tutup Shift Aman: wajib sinkronisasi tuntas -> revoke token -> wipe lokal.
 */
export async function closeCashierShift({ apiToken, onProgress }) {
    onProgress?.('Memeriksa transaksi offline yang belum tersinkron...');

    let remaining = await getPendingTransactions();
    if (remaining.length > 0) {
        if (!navigator.onLine) {
            throw new Error(
                `Masih ada ${remaining.length} transaksi offline belum terkirim. Hubungkan internet terlebih dahulu sebelum menutup shift.`
            );
        }

        onProgress?.(`Menyinkronkan ${remaining.length} transaksi tertunda ke server...`);
        await runFullSync({ apiToken });

        remaining = await getPendingTransactions();
        if (remaining.length > 0) {
            throw new Error(
                `Gagal menyinkronkan ${remaining.length} transaksi. Periksa koneksi server sebelum keluar.`
            );
        }
    }

    onProgress?.('Mencabut sesi autentikasi server...');
    try {
        await fetch('/api/v1/auth/logout', {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${apiToken}`,
                Accept: 'application/json',
            },
        });
    } catch {
        // Tetap lanjutkan pembersihan lokal setelah seluruh transaksi terkonfirmasi masuk server
    }

    onProgress?.('Membersihkan cache data lokal perangkat...');
    await wipeLocalPosData();

    return true;
}
