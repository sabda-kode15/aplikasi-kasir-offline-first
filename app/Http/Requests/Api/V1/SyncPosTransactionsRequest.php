<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;

class SyncPosTransactionsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'transactions' => ['required', 'array', 'min:1', 'max:100'],
            'transactions.*.client_uuid' => ['required', 'uuid'],
            'transactions.*.receipt_number' => ['required', 'string', 'max:50'],
            'transactions.*.payment_method' => ['required', 'string', 'in:cash,qris,debit'],
            'transactions.*.paid_amount' => ['required', 'integer', 'min:0'],
            'transactions.*.transacted_at' => ['required', 'date'],
            'transactions.*.items' => ['required', 'array', 'min:1'],
            'transactions.*.items.*.product_id' => ['required', 'integer', 'exists:products,id'],
            'transactions.*.items.*.qty' => ['required', 'integer', 'min:1'],
            'transactions.*.items.*.unit_price' => ['required', 'integer', 'min:0'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'transactions.required' => 'Daftar transaksi yang akan disinkronkan wajib diisi.',
            'transactions.max' => 'Maksimal 100 transaksi dalam satu batch sinkronisasi.',
            'transactions.*.client_uuid.uuid' => 'Format client_uuid harus berupa UUID yang valid.',
            'transactions.*.items.*.product_id.exists' => 'Salah satu produk dalam transaksi tidak ditemukan di server.',
        ];
    }
}
