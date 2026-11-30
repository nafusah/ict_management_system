<?php

namespace Tests\Feature;

use App\Models\ApiToken;
use App\Models\AppUser;
use App\Models\AuditLog;
use App\Models\Ink;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ReviewFixesTest extends TestCase
{
    use RefreshDatabase;

    private const ALL_REPORTS = ['reports.devices', 'reports.inks', 'reports.subscriptions', 'reports.governance'];

    /** @param list<string> $permissions */
    private function makeUser(string $email, array $permissions): AppUser
    {
        return AppUser::create([
            'name' => 'مستخدم '.$email,
            'email' => $email,
            'password' => Hash::make('secret123'),
            'department' => 'تقنية المعلومات',
            'active' => true,
            'permissions' => $permissions,
        ]);
    }

    private function tokenOf(AppUser $user, string $password = 'secret123'): string
    {
        return (string) $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => $password])->json('token');
    }

    /** @return array<string, mixed> */
    private function userPayload(AppUser $u, array $overrides = []): array
    {
        return array_merge([
            'name' => $u->name, 'email' => $u->email, 'department' => 'IT', 'active' => true,
            'permissions' => $u->permissions,
        ], $overrides);
    }

    // ── الصلاحيات الحصرية ─────────────────────────────────────────

    public function test_exclusive_guard_cannot_be_bypassed_with_capitalised_key(): void
    {
        $admin = $this->makeUser('admin@nafusah.com', ['settings.manage']);
        $token = $this->tokenOf($admin);

        $this->withToken($token)->putJson("/api/users/{$admin->id}", [
            'name' => $admin->name, 'email' => $admin->email, 'department' => 'IT', 'active' => true,
            'Permissions' => ['settings.manage', 'reports.governance'],
        ])->assertForbidden();

        // المفتاحان معاً: الخام بريء والمحوَّل يمنح الصلاحية
        $this->withToken($token)->putJson("/api/users/{$admin->id}", [
            'name' => $admin->name, 'email' => $admin->email, 'department' => 'IT', 'active' => true,
            'permissions' => ['settings.manage'],
            'Permissions' => ['settings.manage', 'reports.governance'],
        ])->assertForbidden();

        $this->withToken($token)->postJson('/api/users', [
            'name' => 'جديد', 'email' => 'new@nafusah.com', 'password' => 'longpass1', 'department' => 'IT',
            'active' => true, 'Permissions' => ['devices.view', 'reports.inks'],
        ])->assertForbidden();

        $this->assertNotContains('reports.governance', $admin->fresh()->permissions);
        $this->assertDatabaseMissing('app_users', ['email' => 'new@nafusah.com']);
    }

    public function test_unknown_permission_is_rejected(): void
    {
        $token = $this->tokenOf($this->makeUser('admin@nafusah.com', ['settings.manage']));

        $this->withToken($token)->postJson('/api/users', [
            'name' => 'جديد', 'email' => 'new@nafusah.com', 'password' => 'longpass1', 'department' => 'IT',
            'active' => true, 'permissions' => ['devices.view', 'super.admin'],
        ])->assertStatus(422);
    }

    // ── الاستيلاء على الحسابات ──────────────────────────────────

    public function test_admin_cannot_take_over_account_holding_exclusive_permissions(): void
    {
        $owner = $this->makeUser('owner@nafusah.com', ['settings.manage', ...self::ALL_REPORTS]);
        $token = $this->tokenOf($this->makeUser('admin@nafusah.com', ['settings.manage']));

        $this->withToken($token)->putJson("/api/users/{$owner->id}", $this->userPayload($owner, ['password' => 'hijacked123']))->assertForbidden();
        $this->withToken($token)->putJson("/api/users/{$owner->id}", $this->userPayload($owner, ['email' => 'mine@nafusah.com']))->assertForbidden();
        $this->withToken($token)->putJson("/api/users/{$owner->id}", $this->userPayload($owner, ['active' => false]))->assertForbidden();
        $this->withToken($token)->deleteJson("/api/users/{$owner->id}")->assertForbidden();

        $this->assertTrue(Hash::check('secret123', $owner->fresh()->password));
        $this->assertSame('owner@nafusah.com', $owner->fresh()->email);
        $this->assertTrue($owner->fresh()->active);
    }

    public function test_owner_can_reset_password_of_regular_user_and_old_sessions_end(): void
    {
        $target = $this->makeUser('tech@nafusah.com', ['devices.view']);
        $targetToken = $this->tokenOf($target);
        $token = $this->tokenOf($this->makeUser('admin@nafusah.com', ['settings.manage']));

        $this->withToken($token)->putJson("/api/users/{$target->id}", $this->userPayload($target, ['password' => 'newpass123']))->assertOk();

        $this->assertSame(0, ApiToken::where('app_user_id', $target->id)->count());
        $this->app['auth']->forgetGuards();
        $this->withToken($targetToken)->getJson('/api/auth/me')->assertUnauthorized();
    }

    // ── كلمة المرور وتسجيل الدخول ───────────────────────────────

    public function test_new_passwords_must_be_at_least_8_chars(): void
    {
        $token = $this->tokenOf($this->makeUser('admin@nafusah.com', ['settings.manage']));

        $this->withToken($token)->postJson('/api/users', [
            'name' => 'جديد', 'email' => 'new@nafusah.com', 'password' => '1234', 'department' => 'IT',
            'active' => true, 'permissions' => ['devices.view'],
        ])->assertStatus(422)->assertJsonValidationErrors('password');

        $this->withToken($token)->postJson('/api/auth/change-password', [
            'currentPassword' => 'secret123', 'newPassword' => 'short',
        ])->assertStatus(422);
    }

    public function test_change_password_revokes_other_sessions_but_keeps_current(): void
    {
        $user = $this->makeUser('me@nafusah.com', ['devices.view']);
        $other = $this->tokenOf($user);
        $current = $this->tokenOf($user);

        $this->withToken($current)->postJson('/api/auth/change-password', [
            'currentPassword' => 'secret123', 'newPassword' => 'brandnew123',
        ])->assertOk();

        $this->withToken($current)->getJson('/api/auth/me')->assertOk();
        $this->withToken($other)->getJson('/api/auth/me')->assertUnauthorized();
    }

    public function test_login_is_rate_limited(): void
    {
        $user = $this->makeUser('me@nafusah.com', ['devices.view']);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'wrong-pass'])->assertUnauthorized();
        }
        $this->postJson('/api/auth/login', ['email' => $user->email, 'password' => 'secret123'])->assertStatus(429);
    }

    // ── الاشتراكات ─────────────────────────────────────────────

    public function test_subscription_without_po_number_saves(): void
    {
        $token = $this->tokenOf($this->makeUser('subs@nafusah.com', ['subscriptions.view', 'subscriptions.manage']));

        $this->withToken($token)->postJson('/api/subscriptions', [
            'serviceName' => 'Zoom', 'provider' => 'Zoom', 'category' => 'software',
            'poNumber' => '', 'endDate' => '2027-01-01',
        ])->assertCreated()->assertJsonPath('poNumber', '');
    }

    public function test_cancelled_status_and_flag_stay_consistent(): void
    {
        $token = $this->tokenOf($this->makeUser('subs@nafusah.com', ['subscriptions.view', 'subscriptions.manage']));

        $this->withToken($token)->postJson('/api/subscriptions', [
            'serviceName' => 'Zoom', 'provider' => 'Zoom', 'category' => 'software',
            'endDate' => '2027-01-01', 'status' => 'cancelled',
        ])->assertCreated()->assertJsonPath('cancelled', true);
    }

    // ── سجل التدقيق ─────────────────────────────────────────────

    public function test_long_audit_summary_is_truncated_to_column_size(): void
    {
        $log = AuditLog::record(null, 'dispensed', 'ink', null, str_repeat('صرف حبر طويل ', 60));

        $this->assertLessThanOrEqual(255, mb_strlen($log->fresh()->summary));
    }

    // ── مخزون الحبر ─────────────────────────────────────────────

    private function makeInk(int $qty): Ink
    {
        return Ink::create(['brand' => 'HP', 'model' => 'HP 415A Black', 'color' => 'black', 'quantity' => $qty, 'alert_threshold' => 2]);
    }

    /** @return array<string, mixed> */
    private function inkPayload(Ink $ink, array $overrides = []): array
    {
        return array_merge([
            'brand' => $ink->brand, 'model' => $ink->model, 'color' => $ink->color,
            'quantity' => $ink->quantity, 'alertThreshold' => $ink->alert_threshold,
        ], $overrides);
    }

    public function test_restock_adds_to_current_server_quantity(): void
    {
        $token = $this->tokenOf($this->makeUser('inks@nafusah.com', ['inks.view', 'inks.manage']));
        $ink = $this->makeInk(10);

        // مستخدم آخر صرف 5 بعد أن فتح الأول الصفحة
        $ink->update(['quantity' => 5]);

        $this->withToken($token)->postJson("/api/inks/{$ink->id}/restock", ['quantity' => 10])
            ->assertOk()->assertJsonPath('quantity', 15);
        $this->assertSame(15, $ink->fresh()->quantity);
    }

    public function test_editing_ink_without_changing_quantity_keeps_concurrent_dispense(): void
    {
        $token = $this->tokenOf($this->makeUser('inks@nafusah.com', ['inks.view', 'inks.manage']));
        $ink = $this->makeInk(10);
        $seen = $this->inkPayload($ink);

        $ink->update(['quantity' => 7]); // صرف متزامن

        $this->withToken($token)->putJson("/api/inks/{$ink->id}", array_merge($seen, ['expectedQuantity' => 10, 'alertThreshold' => 4]))
            ->assertOk();
        $this->assertSame(7, $ink->fresh()->quantity);
        $this->assertSame(4, $ink->fresh()->alert_threshold);
    }

    public function test_editing_ink_quantity_after_concurrent_change_is_rejected(): void
    {
        $token = $this->tokenOf($this->makeUser('inks@nafusah.com', ['inks.view', 'inks.manage']));
        $ink = $this->makeInk(10);

        $ink->update(['quantity' => 7]);

        $this->withToken($token)->putJson("/api/inks/{$ink->id}", $this->inkPayload($ink, ['quantity' => 12, 'expectedQuantity' => 10]))
            ->assertStatus(409);
        $this->assertSame(7, $ink->fresh()->quantity);

        // بدون تغيير متزامن يُقبل التصحيح
        $this->withToken($token)->putJson("/api/inks/{$ink->id}", $this->inkPayload($ink, ['quantity' => 12, 'expectedQuantity' => 7]))
            ->assertOk();
        $this->assertSame(12, $ink->fresh()->quantity);
    }
}
