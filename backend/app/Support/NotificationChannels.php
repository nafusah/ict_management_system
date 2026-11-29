<?php

namespace App\Support;

use App\Models\AppSetting;

/**
 * قنوات إشعارات البريد المنفصلة: لكل قسم مستلمون (To / CC) خاصون به،
 * ولكل حدث مفتاح تشغيل/إيقاف مستقل.
 */
class NotificationChannels
{
    /** القناة => [مفتاح To, مفتاح CC, الاسم المعروض] */
    public const CHANNELS = [
        'devices' => ['device_to_emails', 'device_cc_emails', 'الأجهزة'],
        'inks' => ['notification_to_emails', 'notification_cc_emails', 'الأحبار'],
        'subscriptions' => ['subscription_to_emails', 'subscription_cc_emails', 'الاشتراكات والتراخيص'],
        'governance' => ['governance_to_emails', 'governance_cc_emails', 'التخطيط والحوكمة التقنية'],
    ];

    /** الحدث => القناة التي يتبعها (كلها مفعّلة افتراضياً) */
    public const EVENTS = [
        'device_assigned' => 'devices',
        'device_transferred' => 'devices',
        'device_returned' => 'devices',
        'ink_dispensed' => 'inks',
        'ink_restocked' => 'inks',
        'ink_low_stock' => 'inks',
        'subscription_changed' => 'subscriptions',
        'subscription_expiring' => 'subscriptions',
    ];

    public const EVENTS_KEY = 'notification_events';

    /**
     * @param  array<string, string>|null  $stored
     * @return array{0: list<string>, 1: list<string>}
     */
    public static function recipients(string $channel, ?array $stored = null): array
    {
        [$toKey, $ccKey] = self::CHANNELS[$channel];
        $stored ??= self::stored();

        return [self::parseEmails($stored[$toKey] ?? null), self::parseEmails($stored[$ccKey] ?? null)];
    }

    /** @param array<string, string>|null $stored */
    public static function enabled(string $event, ?array $stored = null): bool
    {
        return self::events($stored)[$event] ?? true;
    }

    /**
     * @param  array<string, string>|null  $stored
     * @return array<string, bool>
     */
    public static function events(?array $stored = null): array
    {
        $stored ??= self::stored();
        $decoded = json_decode((string) ($stored[self::EVENTS_KEY] ?? ''), true);
        $result = [];
        foreach (array_keys(self::EVENTS) as $event) {
            $result[$event] = is_array($decoded) && array_key_exists($event, $decoded) ? (bool) $decoded[$event] : true;
        }

        return $result;
    }

    /** @return array<string, string> */
    public static function stored(): array
    {
        return AppSetting::query()->pluck('value', 'key')->toArray();
    }

    /** @return list<string> */
    public static function parseEmails(?string $raw): array
    {
        $decoded = $raw ? json_decode($raw, true) : null;
        if (! is_array($decoded)) {
            return [];
        }

        return self::normalizeEmails($decoded);
    }

    /**
     * @param  array<int, mixed>  $emails
     * @return list<string>
     */
    public static function normalizeEmails(array $emails): array
    {
        $clean = [];
        foreach ($emails as $email) {
            if (! is_string($email)) {
                continue;
            }
            $normalized = mb_strtolower(trim($email));
            if ($normalized !== '' && filter_var($normalized, FILTER_VALIDATE_EMAIL)) {
                $clean[$normalized] = $normalized;
            }
        }

        return array_values($clean);
    }
}
