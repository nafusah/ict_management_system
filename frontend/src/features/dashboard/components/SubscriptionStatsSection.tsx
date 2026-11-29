import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CalendarClock, CalendarX, ClipboardX, ShieldCheck } from 'lucide-react'
import { cx } from '../../../shared/components/ui'
import { usePermission } from '../../../shared/data/auth'
import { useDataLoading, useSubscriptionCategories, useSubscriptions } from '../../../shared/data/store'
import { SUBSCRIPTION_CATEGORIES, SUBSCRIPTION_STATUSES, daysUntilExpiry, getSubscriptionStatus } from '../../../shared/data/types'
import type { Subscription } from '../../../shared/data/types'
import { Bar, DistributionList, EmptyNote, MetricCard, MonthlyList, Segmented, SoftCard } from './statsUi'
import { countBy, monthKeys, monthLabel } from './statsUtils'

const RENEWAL_WINDOW = 90

const formatDate = (iso: string) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('ar-u-nu-latn', { day: 'numeric', month: 'short', year: 'numeric' })

function DaysBadge({ days }: { days: number }) {
  const text = days < 0 ? `منتهي منذ ${-days} يوم` : days === 0 ? 'ينتهي اليوم' : `بعد ${days} يوم`
  return (
    <span
      className={cx(
        'inline-flex shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums',
        days < 0 ? 'bg-red-50 text-red-700' : days <= 30 ? 'bg-amber-50 text-amber-800' : 'bg-slate-100 text-slate-600',
      )}
    >
      {text}
    </span>
  )
}

/** قسم مؤشرات أداء الاشتراكات والتراخيص في لوحة التحكم (صلاحية dashboard.subscriptions). */
export default function SubscriptionStatsSection() {
  const subscriptions = useSubscriptions()
  const categories = useSubscriptionCategories()
  const loading = useDataLoading() && subscriptions.length === 0
  const canOpen = usePermission(['subscriptions.view', 'subscriptions.manage'])
  const [distTab, setDistTab] = useState<'category' | 'provider' | 'department' | 'status'>('category')

  const stats = useMemo(() => {
    const categoryName = (id: string) => categories.find((c) => c.id === id)?.name ?? SUBSCRIPTION_CATEGORIES[id]?.label ?? id
    const live = subscriptions.filter((s) => !s.cancelled)
    const withDays = live.map((s) => ({ sub: s, days: daysUntilExpiry(s.endDate) }))

    const activeCount = live.filter((s) => getSubscriptionStatus(s) !== 'expired').length
    const expired = withDays.filter((r) => r.days < 0).sort((a, b) => a.days - b.days)
    const next30 = withDays.filter((r) => r.days >= 0 && r.days <= 30)
    const upcoming = withDays.filter((r) => r.days <= RENEWAL_WINDOW).sort((a, b) => a.days - b.days)

    // التجديدات المستحقة في الأشهر الـ 12 القادمة
    const months = monthKeys(12, 'future')
    const perMonth = new Map<string, number>(months.map((m) => [m, 0]))
    for (const s of live) {
      const k = s.endDate.slice(0, 7)
      if (perMonth.has(k)) perMonth.set(k, (perMonth.get(k) ?? 0) + 1)
    }
    const renewalsByMonth = months.map((k, i) => ({ label: monthLabel(k, i === 0 || k.endsWith('-01')), value: perMonth.get(k) ?? 0 }))

    const incomplete = subscriptions
      .map((s) => {
        const missing: string[] = []
        if (!s.poNumber?.trim()) missing.push('رقم أمر الشراء')
        if (!s.provider?.trim()) missing.push('المزود')
        if (!s.department?.trim()) missing.push('الإدارة')
        if (!s.startDate) missing.push('تاريخ البداية')
        return { sub: s, missing }
      })
      .filter((r) => r.missing.length > 0)
      .sort((a, b) => b.missing.length - a.missing.length)

    return {
      liveCount: live.length,
      activeRate: live.length ? Math.round((activeCount / live.length) * 100) : 0,
      activeCount,
      expired,
      next30,
      upcoming,
      renewalsByMonth,
      incomplete,
      byCategory: countBy(live, (s) => categoryName(s.category)),
      byProvider: countBy(live, (s) => s.provider),
      byDepartment: countBy(live, (s) => s.department),
      byStatus: countBy(subscriptions, (s) => SUBSCRIPTION_STATUSES[getSubscriptionStatus(s)].label),
      categoryName,
    }
  }, [subscriptions, categories])

  const name = (s: Subscription) =>
    canOpen ? (
      <Link to="/subscriptions" className="font-bold text-slate-900 hover:text-cobalt">
        {s.serviceName}
      </Link>
    ) : (
      <span className="font-bold text-slate-900">{s.serviceName}</span>
    )

  const distRows =
    distTab === 'category' ? stats.byCategory : distTab === 'provider' ? stats.byProvider : distTab === 'department' ? stats.byDepartment : stats.byStatus
  const distTotal = distTab === 'status' ? subscriptions.length : stats.liveCount

  return (
    <section aria-labelledby="sub-stats-title" className="flex flex-col gap-5">
      <div>
        <h2 id="sub-stats-title" className="text-xl font-extrabold text-slate-900">
          مؤشرات الاشتراكات والتراخيص
        </h2>
        <p className="mt-1 text-sm text-slate-500">السريان والتجديدات القادمة واكتمال البيانات</p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          icon={<ShieldCheck className="size-5" />}
          label="نسبة السريان"
          value={stats.activeRate}
          suffix="%"
          hint={`${stats.activeCount} من ${stats.liveCount} اشتراك غير ملغي`}
          loading={loading}
          footer={<Bar value={stats.activeCount} max={stats.liveCount} />}
        />
        <MetricCard
          icon={<CalendarClock className="size-5" />}
          label="تجديدات خلال 30 يومًا"
          value={stats.next30.length}
          hint={stats.next30[0] ? `الأقرب: ${stats.next30[0].sub.serviceName}` : 'لا تجديدات قريبة'}
          loading={loading}
        />
        <MetricCard
          icon={<CalendarX className="size-5" />}
          label="منتهية دون تجديد"
          value={stats.expired.length}
          hint={stats.expired.length ? 'تحتاج تجديدًا أو إلغاءً' : 'لا يوجد اشتراك منتهٍ'}
          loading={loading}
        />
        <MetricCard
          icon={<ClipboardX className="size-5" />}
          label="بيانات ناقصة"
          value={stats.incomplete.length}
          suffix={subscriptions.length ? `/ ${subscriptions.length}` : undefined}
          hint="أمر شراء أو مزود أو إدارة أو تاريخ"
          loading={loading}
          footer={<Bar value={subscriptions.length - stats.incomplete.length} max={subscriptions.length} />}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <SoftCard
          title="التجديدات القادمة"
          subtitle={`المنتهية وما يستحق خلال ${RENEWAL_WINDOW} يومًا`}
          className="lg:col-span-3"
        >
          {stats.upcoming.length === 0 ? (
            <EmptyNote>لا تجديدات مستحقة خلال {RENEWAL_WINDOW} يومًا</EmptyNote>
          ) : (
            <ul className="max-h-[440px] space-y-1 overflow-y-auto">
              {stats.upcoming.map(({ sub, days }) => (
                <li key={sub.id} className="flex items-center gap-3 rounded-lg p-2.5 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{name(sub)}</p>
                    <p className="truncate text-xs text-slate-400">
                      {[sub.provider, stats.categoryName(sub.category), sub.department].filter(Boolean).join(' • ')}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <DaysBadge days={days} />
                    <span className="text-xs text-slate-400 tabular-nums">{formatDate(sub.endDate)}</span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SoftCard>

        <SoftCard title="توزيع الاشتراكات" subtitle={`${distTotal} اشتراك${distTab === 'status' ? '' : ' غير ملغي'}`} className="lg:col-span-2">
          <Segmented
            value={distTab}
            onChange={setDistTab}
            options={[
              { value: 'category', label: 'الفئة' },
              { value: 'provider', label: 'المزود' },
              { value: 'department', label: 'الإدارة' },
              { value: 'status', label: 'الحالة' },
            ]}
          />
          <DistributionList rows={distRows} total={distTotal} />
        </SoftCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <SoftCard title="التجديدات حسب الشهر" subtitle="عدد الاشتراكات التي تنتهي • 12 شهرًا القادمة">
          <MonthlyList rows={stats.renewalsByMonth} unit="اشتراك" highlight={stats.renewalsByMonth[0]?.label} />
        </SoftCard>

        <SoftCard title="اشتراكات بياناتها ناقصة" subtitle="أكمل البيانات ليسهل التدقيق والتجديد">
          {stats.incomplete.length === 0 ? (
            <EmptyNote>كل البيانات مكتملة</EmptyNote>
          ) : (
            <ul className="max-h-[440px] space-y-1 overflow-y-auto">
              {stats.incomplete.map(({ sub, missing }) => (
                <li key={sub.id} className="flex items-start gap-3 rounded-lg p-2.5 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{name(sub)}</p>
                    <p className="truncate text-xs text-slate-400">{stats.categoryName(sub.category)}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {missing.map((m) => (
                        <span key={m} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-bold text-slate-500 tabular-nums">{missing.length}</span>
                </li>
              ))}
            </ul>
          )}
        </SoftCard>
      </div>
    </section>
  )
}
