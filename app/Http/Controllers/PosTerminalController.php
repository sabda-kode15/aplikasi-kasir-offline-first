<?php

namespace App\Http\Controllers;

use Illuminate\Contracts\View\View;

class PosTerminalController extends Controller
{
    public function __invoke(): View
    {
        return view('pos.index');
    }
}
