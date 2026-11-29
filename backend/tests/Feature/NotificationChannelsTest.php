<?php

namespace Tests\Feature;

use App\Mail\DeviceCustodyMail;
use App\Models\AppSetting;
use App\Models\AppUser;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

class NotificationChannelsTest extends TestCase
{
    use RefreshDatabase;

    /** @param list<string> $permissions */
    private function tokenFor(array $permissions, string $email = 'it@nafusah.com'): string
    {
        AppUser::create([
            'name' => 'فني',
            'email' => $email,
            'password' => Hash::make('secret123'),
            'department' => 'تقنية المعلومات',
            'active' => true,
            'permissions' => $permissions,
        ]);

        return $this->postJson('/api/auth/login', ['email' => $email, 'password' => 'secret123'])->json('token');
    }

    /** @return array<string, mixed> */
    private function baseSettings(array $overrides = []): array
    {
        return array_merge([
            'orgName' => 'تقنية المعلومات',
            'adminName' => 'مدير',
            'adminEmail' => 'admin@nafusah.com',
            'defaultInkThreshold' => 3,
        ], $overrides);
    }

    private function createDevice(string $token): string
    {
        return $this->withToken($token)->postJson('/api/devices', [
            'name' => 'Dell Latitude',
            'serialNumber' => 'SN-1',
            'kind' => 'pcCase',
            'brand' => 'Dell',
            'department' => 'المالية',
            'employee' => 'أحمد',
            'classification' => 'personal',
        ])->assertCreated()->json('id');
    }

    public function test_each_channel_keeps_its_own_recipients(): void
    {
        $token = $this->tokenFor(['settings.manage']);

        $this->withToken($token)->putJson('/api/settings', $this->baseSettings([
            'notificationToEmails' => ['inks@nafusah.com'],
            'subscriptionToEmails' => ['subs@nafusah.com'],
            'deviceToEmails' => ['devices@nafusah.com'],
            'deviceCcEmails' => ['devices-cc@nafusah.com'],
            'governanceToEmails' => ['gov@nafusah.com'],
            'notificationEvents' => ['device_returned' => false],
        ]))->assertOk()
            ->assertJsonPath('deviceToEmails', ['devices@nafusah.com'])
            ->assertJsonPath('deviceCcEmails', ['devices-cc@nafusah.com'])
            ->assertJsonPath('governanceToEmails', ['gov@nafusah.com'])
            ->assertJsonPath('notificationToEmails', ['inks@nafusah.com'])
            ->assertJsonPath('subscriptionToEmails', ['subs@nafusah.com'])
            ->assertJsonPath('notificationEvents.device_returned', false)
            ->assertJsonPath('notificationEvents.device_transferred', true);

        // شاشة الإعدادات العامة لا ترسل الحقول الجديدة، فلا يجب أن تمسحها
        $this->withToken($token)->putJson('/api/settings', $this->baseSettings())
            ->assertOk()
            ->assertJsonPath('deviceToEmails', ['devices@nafusah.com'])
            ->assertJsonPath('notificationEvents.device_returned', false);
    }

    public function test_custody_moves_email_device_recipients_only(): void
    {
        Mail::fake();
        AppSetting::updateOrCreate(['key' => 'device_to_emails'], ['value' => json_encode(['devices@nafusah.com'])]);
        AppSetting::updateOrCreate(['key' => 'notification_to_emails'], ['value' => json_encode(['inks@nafusah.com'])]);

        $token = $this->tokenFor(['devices.view', 'devices.manage']);
        $id = $this->createDevice($token);

        $this->withToken($token)->postJson("/api/devices/{$id}/transfer", [
            'toEmployee' => 'سالم',
            'toDepartment' => 'الموارد البشرية',
        ])->assertOk();

        $this->withToken($token)->postJson("/api/devices/{$id}/return", [])->assertOk();

        Mail::assertSent(DeviceCustodyMail::class, 3); // تسليم + نقل + إرجاع
        Mail::assertSent(DeviceCustodyMail::class, fn (DeviceCustodyMail $m) => $m->hasTo('devices@nafusah.com')
            && ! $m->hasTo('inks@nafusah.com')
            && $m->details['toEmployee'] === 'سالم');
    }

    public function test_disabled_event_is_not_sent(): void
    {
        Mail::fake();
        AppSetting::updateOrCreate(['key' => 'device_to_emails'], ['value' => json_encode(['devices@nafusah.com'])]);
        AppSetting::updateOrCreate(['key' => 'notification_events'], ['value' => json_encode([
            'device_assigned' => false,
            'device_transferred' => true,
            'device_returned' => false,
        ])]);

        $token = $this->tokenFor(['devices.view', 'devices.manage']);
        $id = $this->createDevice($token);
        $this->withToken($token)->postJson("/api/devices/{$id}/transfer", ['toEmployee' => 'سالم', 'toDepartment' => 'HR'])->assertOk();
        $this->withToken($token)->postJson("/api/devices/{$id}/return", [])->assertOk();

        Mail::assertSent(DeviceCustodyMail::class, 1);
        Mail::assertSent(DeviceCustodyMail::class, fn (DeviceCustodyMail $m) => $m->details['actionLabel'] === 'نقل عهدة جهاز');
    }

    public function test_no_device_email_without_recipients(): void
    {
        Mail::fake();
        $token = $this->tokenFor(['devices.view', 'devices.manage']);
        $this->createDevice($token);

        Mail::assertNothingSent();
    }

    public function test_test_email_accepts_new_channels(): void
    {
        $token = $this->tokenFor(['settings.manage']);

        foreach (['devices', 'governance'] as $channel) {
            // بدون مستلمين يجب أن يرفض بـ 422 (وليس خطأ تحقق على اسم القناة)
            $this->withToken($token)->postJson('/api/settings/test-email', ['channel' => $channel, 'to' => []])
                ->assertStatus(422)
                ->assertJsonMissingPath('errors.channel');
        }

        $this->withToken($token)->postJson('/api/settings/test-email', ['channel' => 'payroll'])
            ->assertStatus(422)
            ->assertJsonValidationErrors('channel');
    }
}
