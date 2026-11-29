<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Pos\SyncPosTransactionsAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\V1\SyncPosTransactionsRequest;
use Illuminate\Http\JsonResponse;

class PosTransactionSyncController extends Controller
{
    public function __invoke(
        SyncPosTransactionsRequest $request,
        SyncPosTransactionsAction $syncAction
    ): JsonResponse {
        $results = $syncAction->execute(
            cashier: $request->user(),
            transactions: $request->validated('transactions')
        );

        return response()->json([
            'synced_at' => now()->toIso8601String(),
            'results' => $results,
        ]);
    }
}
