<?php

use App\Models\AppUser;
use Illuminate\Database\Migrations\Migration;

/**
 * تقسيم صلاحية "طباعة التقارير" (reports.print) إلى صلاحية مستقلة لكل تقرير.
 * من كان يملك reports.print يحصل على الصلاحيات الأربع.
 */
return new class extends Migration
{
    private const SPLIT = ['reports.devices', 'reports.inks', 'reports.subscriptions', 'reports.governance'];

    public function up(): void
    {
        AppUser::withTrashed()->get()->each(function (AppUser $user): void {
            $perms = is_array($user->permissions) ? $user->permissions : [];
            if (! in_array('reports.print', $perms, true)) {
                return;
            }
            $perms = array_values(array_diff($perms, ['reports.print']));
            $user->permissions = array_values(array_unique(array_merge($perms, self::SPLIT)));
            $user->save();
        });
    }

    public function down(): void
    {
        AppUser::withTrashed()->get()->each(function (AppUser $user): void {
            $perms = is_array($user->permissions) ? $user->permissions : [];
            if (! array_intersect(self::SPLIT, $perms)) {
                return;
            }
            $perms = array_values(array_diff($perms, self::SPLIT));
            $perms[] = 'reports.print';
            $user->permissions = $perms;
            $user->save();
        });
    }
};
