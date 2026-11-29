<?php

namespace App\Services;

use App\Mail\DeviceCustodyMail;
use App\Models\AppUser;
use App\Models\Device;
use App\Models\DeviceCustodyRecord;
use App\Models\DeviceType;
use App\Support\NotificationChannels;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Throwable;

class DeviceNotificationService
{
    /** الإجراء => [مفتاح الحدث, عنوان الإشعار] */
    private const ACTIONS = [
        'assigned' => ['device_assigned', 'تسليم جهاز (عهدة جديدة)'],
        'transferred' => ['device_transferred', 'نقل عهدة جهاز'],
        'returned' => ['device_returned', 'إرجاع جهاز إلى المخزن'],
    ];

    private const CONDITIONS = [
        'new' => 'جديد',
        'good' => 'جيد',
        'fair' => 'مقبول',
        'damaged' => 'تالف',
    ];

    private const BUILTIN_KINDS = [
        'monitor' => 'شاشة',
        'pcCase' => 'كيس',
        'phone' => 'هاتف',
        'printer' => 'طابعة',
        'other' => 'أخرى',
    ];

    public function notifyCustody(Device $device, DeviceCustodyRecord $record, ?AppUser $performedBy): void
    {
        [$event, $label] = self::ACTIONS[$record->action] ?? [null, null];
        if (! $event) {
            return;
        }

        $stored = NotificationChannels::stored();
        if (! NotificationChannels::enabled($event, $stored)) {
            return;
        }

        [$to, $cc] = NotificationChannels::recipients('devices', $stored);
        if (empty($to)) {
            return;
        }

        $kind = DeviceType::query()->whereKey($device->kind)->value('label')
            ?? self::BUILTIN_KINDS[$device->kind]
            ?? (string) $device->kind;

        try {
            $mailer = Mail::mailer('msgraph')->to($to);
            if (! empty($cc)) {
                $mailer->cc($cc);
            }
            $mailer->send(new DeviceCustodyMail([
                'orgName' => $stored['org_name'] ?? 'إدارة الاتصالات وتقنية المعلومات',
                'actionLabel' => $label,
                'deviceName' => (string) $device->name,
                'deviceId' => (string) $device->id,
                'serialNumber' => (string) $device->serial_number,
                'kind' => (string) $kind,
                'brand' => (string) $device->brand,
                'fromEmployee' => $record->from_employee,
                'fromDepartment' => $record->from_department,
                'toEmployee' => (string) $record->to_employee,
                'toDepartment' => (string) $record->to_department,
                'date' => substr((string) $record->date, 0, 10),
                'condition' => $record->condition ? (self::CONDITIONS[$record->condition] ?? $record->condition) : null,
                'notes' => $record->notes,
                'performedBy' => $performedBy?->name ?? $record->performed_by_name ?? 'النظام',
            ]));
        } catch (Throwable $e) {
            Log::warning('Failed to send device custody notification email.', [
                'error' => $e->getMessage(),
                'device_id' => $device->id,
                'action' => $record->action,
            ]);
        }
    }
}
