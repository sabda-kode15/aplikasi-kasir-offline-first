<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PosTransaction extends Model
{
    protected $fillable = [
        'client_uuid',
        'cashier_id',
        'receipt_number',
        'payment_method',
        'grand_total',
        'paid_amount',
        'change_amount',
        'has_stock_conflict',
        'transacted_at',
    ];

    protected function casts(): array
    {
        return [
            'grand_total' => 'integer',
            'paid_amount' => 'integer',
            'change_amount' => 'integer',
            'has_stock_conflict' => 'boolean',
            'transacted_at' => 'datetime',
        ];
    }

    public function cashier(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cashier_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(PosTransactionItem::class);
    }
}
