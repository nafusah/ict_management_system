<?php

namespace Tests\Feature;

use App\Models\AppUser;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

/** صلاحيات إحصائيات لوحة التحكم: كل قسم يقرأ بياناته فقط ولا يعدّل شيئاً. */
class DashboardStatsPermissionsTest extends TestCase
{
    use RefreshDatabase;

    /** @param list<string> $permissions */
    private function tokenFor(array $permissions): string
    {
        $user = AppUser::create([
            'name' => 'مستخدم إحصائيات',
            'email' => 'stats@nafusah.com',
            'password' => Hash::make('secret123'),
            'department' => 'تقنية المعلومات',
            'active' => true,
            'permissions' => $permissions,
        ]);

        return $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'secret123'])->json('token');
    }

    public function test_ink_dashboard_permission_reads_stock_and_dispenses_only(): void
    {
        $token = $this->tokenFor(['dashboard.inks']);

        $this->withToken($token)->getJson('/api/inks')->assertOk();
        $this->withToken($token)->getJson('/api/inks/dispenses')->assertOk();
        $this->withToken($token)->postJson('/api/inks', [])->assertForbidden();
        $this->withToken($token)->getJson('/api/subscriptions')->assertForbidden();
        $this->withToken($token)->getJson('/api/devices')->assertForbidden();
    }

    public function test_subscription_dashboard_permission_reads_subscriptions_only(): void
    {
        $token = $this->tokenFor(['dashboard.subscriptions']);

        $this->withToken($token)->getJson('/api/subscriptions')->assertOk();
        $this->withToken($token)->getJson('/api/dictionary/subscription-categories')->assertOk();
        $this->withToken($token)->postJson('/api/subscriptions', [])->assertForbidden();
        $this->withToken($token)->getJson('/api/inks/dispenses')->assertForbidden();
    }
}
