<?php

namespace App\Models;

use App\Models\Concerns\HasPrefixedId;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class AppUser extends Model
{
    use HasPrefixedId;
    use SoftDeletes;

    public $incrementing = false;
    protected $keyType = 'string';

    /** كل الصلاحيات المعروفة في النظام (مطابقة لـ PERMISSIONS في الواجهة). */
    public const ALL_PERMISSIONS = [
        'dashboard.devices', 'dashboard.inks', 'dashboard.subscriptions',
        'devices.view', 'devices.manage',
        'inks.view', 'inks.manage', 'inks.vouchers.view', 'inks.vouchers.create', 'inks.vouchers.approve',
        'subscriptions.view', 'subscriptions.manage',
        'dictionary.deviceTypes', 'dictionary.printerTypes', 'dictionary.inkColors', 'dictionary.brands', 'dictionary.services',
        'settings.manage', 'employees.manage',
        'strategy.view', 'strategy.manage', 'projects.view', 'projects.manage',
        'reports.devices', 'reports.inks', 'reports.subscriptions', 'reports.governance',
    ];

    protected $fillable = ['id', 'name', 'email', 'password', 'department', 'active', 'permissions'];

    protected $hidden = ['password'];

    protected $casts = [
        'active' => 'boolean',
        'permissions' => 'array',
        'password' => 'hashed',
    ];

    protected static function idPrefix(): string
    {
        return 'USR';
    }

    public function hasPermission(string $permission): bool
    {
        $perms = $this->permissions ?? [];
        return in_array($permission, $perms, true);
    }

    /** @param array<int, string> $permissions */
    public function hasAnyPermission(array $permissions): bool
    {
        foreach ($permissions as $perm) {
            if ($this->hasPermission($perm)) {
                return true;
            }
        }
        return false;
    }
}
