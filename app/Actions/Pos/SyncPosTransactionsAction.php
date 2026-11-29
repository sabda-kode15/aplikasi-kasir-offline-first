<?php

namespace App\Actions\Pos;

use App\Models\PosTransaction;
use App\Models\Product;
use App\Models\User;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

readonly class SyncPosTransactionsAction
{
    /**
     * Memproses daftar transaksi dari terminal kasir secara idempoten per client_uuid.
     *
     * @param User $cashier
     * @param array<int, array<string, mixed>> $transactions
     * @return array<int, array{client_uuid: string, status: string, server_id: int|null}>
     * @throws \Throwable
     */
    public function execute(User $cashier, array $transactions): array
    {
        $results = [];

        foreach ($transactions as $trxData) {
            $clientUuid = (string) $trxData['client_uuid'];

            $existing = PosTransaction::where('client_uuid', $clientUuid)->first();
            if ($existing) {
                $results[] = [
                    'client_uuid' => $clientUuid,
                    'status' => 'already_synced',
                    'server_id' => $existing->id,
                ];
                continue;
            }

            try {
                $saved = DB::transaction(function () use ($cashier, $trxData, $clientUuid) {
                    $calculatedTotal = 0;
                    $hasStockConflict = false;
                    $preparedItems = [];

                    foreach ($trxData['items'] as $item) {
                        $product = Product::whereKey($item['product_id'])
                            ->lockForUpdate()
                            ->firstOrFail();

                        $qty = (int) $item['qty'];
                        $unitPrice = (int) $item['unit_price'];
                        $subtotal = $qty * $unitPrice;
                        $calculatedTotal += $subtotal;

                        if ($product->stock < $qty) {
                            $hasStockConflict = true;
                        }

                        $product->decrement('stock', $qty);

                        $preparedItems[] = [
                            'product_id' => $product->id,
                            'product_name_snapshot' => $product->name,
                            'qty' => $qty,
                            'unit_price' => $unitPrice,
                            'subtotal' => $subtotal,
                        ];
                    }

                    $paidAmount = (int) $trxData['paid_amount'];

                    $transaction = PosTransaction::create([
                        'client_uuid' => $clientUuid,
                        'cashier_id' => $cashier->id,
                        'receipt_number' => (string) $trxData['receipt_number'],
                        'payment_method' => (string) ($trxData['payment_method'] ?? 'cash'),
                        'grand_total' => $calculatedTotal,
                        'paid_amount' => $paidAmount,
                        'change_amount' => max(0, $paidAmount - $calculatedTotal),
                        'has_stock_conflict' => $hasStockConflict,
                        'transacted_at' => Carbon::parse($trxData['transacted_at']),
                    ]);

                    $transaction->items()->createMany($preparedItems);

                    return $transaction;
                });

                $results[] = [
                    'client_uuid' => $clientUuid,
                    'status' => $saved->has_stock_conflict ? 'conflict_flagged' : 'synced',
                    'server_id' => $saved->id,
                ];
            } catch (UniqueConstraintViolationException) {
                $duplicate = PosTransaction::where('client_uuid', $clientUuid)->first();

                $results[] = [
                    'client_uuid' => $clientUuid,
                    'status' => 'already_synced',
                    'server_id' => $duplicate?->id,
                ];
            }
        }

        return $results;
    }
}
