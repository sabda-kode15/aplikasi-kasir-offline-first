<?php

namespace Database\Seeders;

use App\Models\Product;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // 1. Buat atau perbarui akun Kasir Utama
        $cashier = User::updateOrCreate(
            ['email' => 'kasir@tokomandiri.test'],
            [
                'name' => 'Kasir Utama (Shift Pagi)',
                'password' => Hash::make('password123'),
                'email_verified_at' => now(),
            ]
        );

        // Hapus token lama dengan nama terminal yang sama agar tidak menumpuk saat re-seed
        $cashier->tokens()->where('name', 'pos-terminal-01')->delete();
        $plainTextToken = $cashier->createToken('pos-terminal-01')->plainTextToken;

        // 2. Daftar 15 Produk Ritel & Kedai Kopi (Harga dalam Rupiah bulat)
        $products = [
            [
                'sku' => 'KOP-001',
                'barcode' => '8991001000012',
                'name' => 'Kopi Susu Aren 250ml',
                'price' => 18000,
                'stock' => 45,
                'is_active' => true,
            ],
            [
                'sku' => 'KOP-002',
                'barcode' => '8991001000029',
                'name' => 'Americano Dingin 250ml',
                'price' => 15000,
                'stock' => 35,
                'is_active' => true,
            ],
            [
                'sku' => 'KOP-003',
                'barcode' => '8991001000036',
                'name' => 'Caffe Latte Panas',
                'price' => 20000,
                'stock' => 30,
                'is_active' => true,
            ],
            [
                'sku' => 'KOP-004',
                'barcode' => '8991001000043',
                'name' => 'Caramel Macchiato',
                'price' => 25000,
                'stock' => 24,
                'is_active' => true,
            ],
            [
                'sku' => 'TEH-001',
                'barcode' => '8991002000019',
                'name' => 'Matcha Latte Dingin',
                'price' => 24000,
                'stock' => 20,
                'is_active' => true,
            ],
            [
                'sku' => 'TEH-002',
                'barcode' => '8991002000026',
                'name' => 'Lychee Iced Tea',
                'price' => 16000,
                'stock' => 40,
                'is_active' => true,
            ],
            [
                'sku' => 'TEH-003',
                'barcode' => '8991002000033',
                'name' => 'Lemon Tea Segar',
                'price' => 14000,
                'stock' => 50,
                'is_active' => true,
            ],
            [
                'sku' => 'ROT-001',
                'barcode' => '8991003000016',
                'name' => 'Croissant Butter',
                'price' => 22000,
                'stock' => 15,
                'is_active' => true,
            ],
            [
                'sku' => 'ROT-002',
                'barcode' => '8991003000023',
                'name' => 'Pain au Chocolat',
                'price' => 24000,
                'stock' => 12,
                'is_active' => true,
            ],
            [
                'sku' => 'ROT-003',
                'barcode' => '8991003000030',
                'name' => 'Cinnamon Roll Glaze',
                'price' => 21000,
                'stock' => 18,
                'is_active' => true,
            ],
            [
                'sku' => 'SNK-001',
                'barcode' => '8991004000013',
                'name' => 'Kentang Goreng Truffle',
                'price' => 20000,
                'stock' => 28,
                'is_active' => true,
            ],
            [
                'sku' => 'SNK-002',
                'barcode' => '8991004000020',
                'name' => 'Chicken Popcorn Crispy',
                'price' => 25000,
                'stock' => 22,
                'is_active' => true,
            ],
            [
                'sku' => 'AIR-001',
                'barcode' => '8991005000010',
                'name' => 'Air Mineral 600ml',
                'price' => 5000,
                'stock' => 100,
                'is_active' => true,
            ],
            [
                'sku' => 'BJI-001',
                'barcode' => '8991006000017',
                'name' => 'Biji Kopi Arabika Gayo 250g',
                'price' => 85000,
                'stock' => 10,
                'is_active' => true,
            ],
            [
                'sku' => 'BJI-002',
                'barcode' => '8991006000024',
                'name' => 'Biji Kopi House Blend 500g',
                'price' => 145000,
                'stock' => 8,
                'is_active' => true,
            ],
        ];

        foreach ($products as $item) {
            Product::updateOrCreate(
                ['sku' => $item['sku']],
                $item
            );
        }

        // 3. Tampilkan kredensial & token di output terminal Artisan
        if ($this->command) {
            $this->command->newLine();
            $this->command->info('=== DATA UJI COBA POS OFFLINE-FIRST BERHASIL DIBUAT ===');
            $this->command->line('Email Kasir   : kasir@tokomandiri.test');
            $this->command->line('Password      : password123');
            $this->command->line('Total Produk  : ' . count($products) . ' item');
            $this->command->warn('Sanctum Token : ' . $plainTextToken);
            $this->command->line('Simpan token di Console browser: sessionStorage.setItem("pos_api_token", "' . $plainTextToken . '")');
            $this->command->newLine();
        }
    }
}
