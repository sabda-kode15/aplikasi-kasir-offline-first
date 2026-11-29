<?php

// database/migrations/2026_11_26_000001_create_pos_core_tables.php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('products', function (Blueprint $table) {
            $table->id();
            $table->string('sku', 64)->unique();
            $table->string('barcode', 64)->nullable()->index();
            $table->string('name', 160);
            $table->unsignedBigInteger('price'); // Simpan dalam satuan rupiah bulat (hindari float)
            $table->integer('stock')->default(0); // Menggunakan signed integer untuk toleransi selisih stok offline
            $table->boolean('is_active')->default(true);
            $table->timestamps();

            $table->index(['is_active', 'updated_at'], 'products_delta_sync_idx');
        });

        Schema::create('pos_transactions', function (Blueprint $table) {
            $table->id();
            $table->uuid('client_uuid')->unique(); // Kunci idempotensi dari perangkat kasir
            $table->foreignId('cashier_id')->constrained('users')->restrictOnDelete();
            $table->string('receipt_number', 50)->unique();
            $table->string('payment_method', 30)->default('cash');
            $table->unsignedBigInteger('grand_total');
            $table->unsignedBigInteger('paid_amount');
            $table->unsignedBigInteger('change_amount')->default(0);
            $table->boolean('has_stock_conflict')->default(false);
            $table->timestamp('transacted_at'); // Waktu transaksi asli di perangkat kasir
            $table->timestamps();
        });

        Schema::create('pos_transaction_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pos_transaction_id')->constrained()->cascadeOnDelete();
            $table->foreignId('product_id')->constrained()->restrictOnDelete();
            $table->string('product_name_snapshot', 160);
            $table->unsignedInteger('qty');
            $table->unsignedBigInteger('unit_price');
            $table->unsignedBigInteger('subtotal');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pos_transaction_items');
        Schema::dropIfExists('pos_transactions');
        Schema::dropIfExists('products');
    }
};
