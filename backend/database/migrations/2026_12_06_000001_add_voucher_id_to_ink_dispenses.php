<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('ink_dispenses', function (Blueprint $table) {
            // ربط سجل الصرف بإذن الصرف الذي أنتجه، لعكسه بدقة عند حذف الإذن
            $table->string('voucher_id', 32)->nullable()->index()->after('ink_id');
        });
    }

    public function down(): void
    {
        Schema::table('ink_dispenses', function (Blueprint $table) {
            $table->dropIndex(['voucher_id']);
            $table->dropColumn('voucher_id');
        });
    }
};
