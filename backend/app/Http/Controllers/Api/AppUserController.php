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

    /** @return array<string, mixed> */
    private function validatedInput(Request $request, ?string $id = null): array
    {
        // نتحقق من نفس المدخلات التي ستُحفظ (بعد toSnake)، لا من $request->input الخام،
        // حتى لا يُتجاوز الفحص بإرسال مفتاح بحالة أحرف مختلفة مثل "Permissions".
        return validator($this->toSnake($request->all()), $this->rules($id))->validate();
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

        $passwordChanged = isset($validated['password']);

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
}
