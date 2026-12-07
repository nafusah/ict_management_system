<?php

namespace App\Http\Controllers\Api;

use App\Models\SubscriptionCategory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\Rule;

class SubscriptionCategoryController extends CrudController
{
    protected function modelClass(): string
    {
        return SubscriptionCategory::class;
    }

    protected function rules(?string $id = null): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'icon' => ['nullable', Rule::in(['monitor', 'cloud', 'security', 'network', 'wifi', 'layers'])],
            'image' => ['nullable', 'string', 'max:1000000', 'starts_with:data:image/'],
        ];
    }

    protected function prepareForSave(array $validated, ?Model $existing = null): array
    {
        // العمود NOT NULL بقيمة افتراضية 'layers'
        if (array_key_exists('icon', $validated) && $validated['icon'] === null) {
            $validated['icon'] = 'layers';
        }

        return $validated;
    }
}
