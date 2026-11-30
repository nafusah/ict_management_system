<?php

namespace App\Http\Controllers\Api;

use App\Models\ApiToken;
use App\Models\AppUser;
use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AppUserController extends CrudController
{
    protected function modelClass(): string
    {
        return AppUser::class;
    }

    protected function rules(?string $id = null): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('app_users', 'email')->ignore($id)],
            'password' => [$id ? 'nullable' : 'required', 'string', 'min:8', 'max:255'],
            'department' => ['required', 'string', 'max:255'],
            'active' => ['required', 'boolean'],
            'permissions' => ['required', 'array', 'min:1'],
            'permissions.*' => ['string', Rule::in(AppUser::ALL_PERMISSIONS)],
        ];
    }

    /** صلاحيات حصرية: لا يمنحها ولا يسحبها إلا من يملكها. */
    public const EXCLUSIVE_PERMISSIONS = [
        'reports.devices' => 'تقرير الأجهزة',
        'reports.inks' => 'تقرير الأحبار',
        'reports.subscriptions' => 'تقرير الاشتراكات',
        'reports.governance' => 'تقرير التخطيط والحوكمة',
    ];

    /**
     * @param array<int, string> $before
     * @param array<int, string> $after
     */
    private function guardExclusivePermissions(Request $request, array $before, array $after): ?JsonResponse
    {
        $actor = $this->currentUser($request);
        foreach (self::EXCLUSIVE_PERMISSIONS as $perm => $label) {
            $changed = in_array($perm, $before, true) !== in_array($perm, $after, true);
            if ($changed && ! $actor?->hasPermission($perm)) {
                return response()->json([
                    'message' => 'صلاحية "'.$label.'" حصرية، ولا يمنحها أو يسحبها إلا من يملكها.',
                ], 403);
            }
        }

        return null;
    }

    /**
     * المستخدم الذي يملك صلاحية حصرية لا يملكها المنفّذ محمي من تغيير بيانات الدخول
     * (كلمة المرور، البريد، التفعيل) ومن الحذف؛ وإلا أمكن الاستيلاء على حسابه وصلاحياته.
     */
    private function isProtectedFrom(?AppUser $actor, AppUser $target): bool
    {
        if ($actor && $actor->getKey() === $target->getKey()) {
            return false;
        }
        foreach (array_keys(self::EXCLUSIVE_PERMISSIONS) as $perm) {
            if ($target->hasPermission($perm) && ! $actor?->hasPermission($perm)) {
                return true;
            }
        }

        return false;
    }

    private function protectedResponse(): JsonResponse
    {
        return response()->json([
            'message' => 'لا يمكنك تغيير بيانات الدخول أو حذف مستخدم يملك صلاحيات حصرية لا تملكها.',
        ], 403);
    }

    /** @return array<string, mixed> */
    private function validatedInput(Request $request, ?string $id = null): array
    {
        // نتحقق من نفس المدخلات التي ستُحفظ (بعد toSnake)، لا من $request->input الخام،
        // حتى لا يُتجاوز الفحص بإرسال مفتاح بحالة أحرف مختلفة مثل "Permissions".
        return validator($this->toSnake($request->all()), $this->rules($id))->validate();
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $this->validatedInput($request);
        if ($denied = $this->guardExclusivePermissions($request, [], $validated['permissions'])) {
            return $denied;
        }

        return parent::store($request);
    }

    public function update(Request $request, string $id): JsonResponse
    {
        /** @var AppUser $item */
        $item = AppUser::findOrFail($id);
        $before = $item->toArray();
        $actor = $this->currentUser($request);

        $validated = $this->validatedInput($request, $id);
        if (empty($validated['password'])) {
            unset($validated['password']);
        }

        $denied = $this->guardExclusivePermissions(
            $request,
            is_array($item->permissions) ? $item->permissions : [],
            $validated['permissions'],
        );
        if ($denied) {
            return $denied;
        }

        $passwordChanged = isset($validated['password']);
        $credentialsChanged = $passwordChanged
            || strcasecmp((string) $validated['email'], (string) $item->email) !== 0
            || (bool) $validated['active'] !== (bool) $item->active;
        if ($credentialsChanged && $this->isProtectedFrom($actor, $item)) {
            return $this->protectedResponse();
        }

        $item->update($validated);
        $after = $item->fresh()->toArray();

        if ($passwordChanged) {
            // إعادة تعيين كلمة المرور تُنهي جلسات المستخدم المفتوحة (عدا جلسة المنفّذ إن كان هو نفسه)
            $currentToken = $request->attributes->get('api_token');
            ApiToken::where('app_user_id', $item->getKey())
                ->when($currentToken, fn ($q) => $q->where('id', '!=', $currentToken->id))
                ->delete();
        }

        AuditLog::record(
            $actor,
            'updated',
            $this->entityType(),
            (string) $item->getKey(),
            'تعديل: '.$this->itemLabel($item),
            $before,
            $after,
            $request,
        );

        return response()->json($this->toCamel($after));
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        /** @var AppUser $item */
        $item = AppUser::findOrFail($id);
        if ($this->isProtectedFrom($this->currentUser($request), $item)) {
            return $this->protectedResponse();
        }

        return parent::destroy($request, $id);
    }
}
