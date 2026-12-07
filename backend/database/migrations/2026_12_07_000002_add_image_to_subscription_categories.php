<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('subscription_categories', function (Blueprint $table) {
            // صورة التصنيف كـ data URL مضغوط من الواجهة؛ تحل محل الأيقونة في بطاقة التصنيف
            $table->longText('image')->nullable()->after('icon');
        });
    }

    public function down(): void
    {
        Schema::table('subscription_categories', function (Blueprint $table) {
            $table->dropColumn('image');
        });
    }
};
