<?php

use App\Http\Controllers\PosTerminalController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return redirect()->route('pos.terminal');
});

Route::get('/pos', PosTerminalController::class)->name('pos.terminal');
