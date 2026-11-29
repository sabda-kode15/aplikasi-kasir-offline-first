<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class PosCatalogController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $request->validate([
            'updated_since' => ['nullable', 'date'],
        ]);

        $query = Product::query()
            ->select([
                'id',
                'sku',
                'barcode',
                'name',
                'price',
                'stock',
                'is_active',
                'updated_at',
            ])
            ->orderBy('id');

        if ($request->filled('updated_since')) {
            $since = Carbon::parse($request->string('updated_since'));
            $query->where('updated_at', '>=', $since);
        } else {
            $query->where('is_active', true);
        }

        return response()->json([
            'server_time' => now()->toIso8601String(),
            'products' => $query->get(),
        ]);
    }
}
