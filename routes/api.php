<?php

use App\Http\Controllers\Api\V1\PosCatalogController;
use App\Http\Controllers\Api\V1\PosTransactionSyncController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', function (Request $request) {
        return $request->user();
    });

    Route::prefix('v1/pos')->group(function () {
        Route::get('/catalog', [PosCatalogController::class, 'index'])
            ->name('api.pos.catalog');

        Route::post('/transactions/sync', PosTransactionSyncController::class)
            ->name('api.pos.transactions.sync');
    });
});
