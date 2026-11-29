<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AppUser;
use App\Models\AuditLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/**
 * التقارير تُبنى في الواجهة من البيانات المتاحة للمستخدم،
 * لكن كل عملية طباعة تمر من هنا أولاً: يتحقق الخادم من صلاحية التقرير المعني (reports.<section>)
 * ويسجل العملية في سجل التدقيق.
 */
class ReportController extends Controller
{
    public const SECTIONS = [
        'devices' => 'الأجهزة',
        'inks' => 'الأحبار',
        'subscriptions' => 'الاشتراكات',
        'governance' => 'التخطيط والحوكمة التقنية',
    ];

    public function logPrint(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'section' => ['required', Rule::in(array_keys(self::SECTIONS))],
            'filters' => ['nullable', 'string', 'max:500'],
            'rows' => ['nullable', 'integer', 'min:0'],
        ]);

        /** @var AppUser|null $user */
        $user = $request->attributes->get('app_user');

        // لكل تقرير صلاحية مستقلة: reports.devices / reports.inks / reports.subscriptions / reports.governance
        if (! $user?->hasPermission('reports.'.$validated['section'])) {
            return response()->json(['message' => 'ليس لديك صلاحية طباعة هذا التقرير.'], 403);
        }

        $summary = 'طباعة تقرير '.self::SECTIONS[$validated['section']];
        if (! empty($validated['filters'])) {
            $summary .= ' ('.$validated['filters'].')';
        }

        $log = AuditLog::record(
            $user,
            'printed',
            'report',
            $validated['section'],
            $summary,
            null,
            ['filters' => $validated['filters'] ?? null, 'rows' => $validated['rows'] ?? null],
            $request,
        );

        return response()->json([
            'ok' => true,
            'reference' => sprintf('RPT-%06d', $log->id),
            'printedAt' => $log->created_at?->toIso8601String(),
        ]);
    }
}
