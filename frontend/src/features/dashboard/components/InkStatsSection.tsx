import { useMemo, useState } from 'react'
import { ChevronDown, PackageX, Printer, TrendingUp } from 'lucide-react'
import { cx } from '../../../shared/components/ui'
import { useDataLoading, useInkColors, useInkDispenses, useInks, usePrinterTypes } from '../../../shared/data/store'
import { isLowStock } from '../../../shared/data/types'
import type { Ink } from '../../../shared/data/types'
import { Avatar, Bar, DistributionList, EmptyNote, MetricCard, MonthlyList, Segmented, SoftCard } from './statsUi'
import { UNSET, type Row, monthKey, monthKeys, monthLabel, sumBy } from './statsUtils'

type Period = 'month' | 'quarter' | 'year'

const PERIOD_DAYS: Record<Period, number> = { month: 30, quarter: 90, year: 365 }
const COVER_WINDOW_DAYS = 90

/** قسم إحصائيات خراطيش الأحبار في لوحة التحكم (صلاحية dashboard.inks). */
export default function InkStatsSection() {
  const inks = useInks()
  const dispenses = useInkDispenses()
  const printerTypes = usePrinterTypes()
  const inkColors = useInkColors()
  const loading = useDataLoading() && inks.length === 0
  const [period, setPeriod] = useState<Period>('quarter')
  const [openDept, setOpenDept] = useState<string | null>(null)
  const [stockTab, setStockTab] = useState<'top' | 'printer' | 'color'>('top')

  const stats = useMemo(() => {
    const inkById = new Map(inks.map((i) => [i.id, i]))
    const colorName = (id: string) => inkColors.find((c) => c.id === id)?.name ?? id
    const printerName = (id?: string | null) => printerTypes.find((p) => p.id === id)?.name ?? UNSET
    const inkName = (i?: Ink) => (i ? `${i.model} • ${colorName(i.color)}` : 'صنف محذوف')

    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const ageDays = (date: string) => (today.getTime() - new Date(`${date.slice(0, 10)}T00:00:00`).getTime()) / 86_400_000
    const within = (days: number) => dispenses.filter((d) => ageDays(d.date) < days)

    // الصرف الشهري لآخر 6 أشهر
    const months = monthKeys(6, 'past')
    const perMonth = new Map<string, number>(months.map((m) => [m, 0]))
    for (const d of dispenses) {
      const k = d.date.slice(0, 7)
      if (perMonth.has(k)) perMonth.set(k, (perMonth.get(k) ?? 0) + d.quantity)
    }
    const monthly = months.map((k) => ({ label: monthLabel(k), value: perMonth.get(k) ?? 0 }))
    const thisMonth = perMonth.get(monthKey(today)) ?? 0
    const lastMonth = perMonth.get(months[months.length - 2]) ?? 0
    const avgMonthly = Math.round(months.slice(0, -1).reduce((s, k) => s + (perMonth.get(k) ?? 0), 0) / (months.length - 1))

    // الاستهلاك حسب الإدارة لكل فترة
    const byDepartment = (Object.keys(PERIOD_DAYS) as Period[]).reduce(
      (acc, p) => {
        const list = within(PERIOD_DAYS[p])
        acc[p] = sumBy(list, (d) => d.department, (d) => d.quantity).map((r) => ({
          ...r,
          items: sumBy(
            list.filter((d) => (d.department?.trim() || UNSET) === r.label),
            (d) => inkName(inkById.get(d.inkId)),
            (d) => d.quantity,
          ),
        }))
        return acc
      },
      {} as Record<Period, (Row & { items: Row[] })[]>,
    )

    // الأكثر صرفًا خلال سنة
    const topItems = sumBy(within(365), (d) => inkName(inkById.get(d.inkId)), (d) => d.quantity).slice(0, 8)

    // تقدير مدة كفاية المخزون من متوسط آخر 90 يومًا
    const recent = new Map<string, number>()
    for (const d of within(COVER_WINDOW_DAYS)) recent.set(d.inkId, (recent.get(d.inkId) ?? 0) + d.quantity)
    const coverDays = (i: Ink) => {
      const used = recent.get(i.id) ?? 0
      return used > 0 ? Math.floor(i.quantity / (used / COVER_WINDOW_DAYS)) : null
    }

    const reorder = inks
      .map((i) => ({ ink: i, name: inkName(i), printer: printerName(i.printerTypeId), cover: coverDays(i) }))
      .filter((r) => isLowStock(r.ink) || (r.cover !== null && r.cover <= 30))
      .sort((a, b) => a.ink.quantity - a.ink.alertThreshold - (b.ink.quantity - b.ink.alertThreshold) || (a.cover ?? 1e9) - (b.cover ?? 1e9))

    const stockTotal = inks.reduce((s, i) => s + i.quantity, 0)
    const byPrinter = sumBy(inks, (i) => printerName(i.printerTypeId), (i) => i.quantity).filter((r) => r.value > 0)
    const byColor = sumBy(inks, (i) => colorName(i.color), (i) => i.quantity).filter((r) => r.value > 0)

    return {
      monthly,
      thisMonth,
      lastMonth,
      avgMonthly,
      byDepartment,
      topItems,
      reorder,
      stockTotal,
      byPrinter,
      byColor,
      lowCount: inks.filter(isLowStock).length,
      outCount: inks.filter((i) => i.quantity <= 0).length,
      thisMonthLabel: monthLabel(monthKey(today)),
    }
  }, [inks, dispenses, printerTypes, inkColors])

  const depts = stats.byDepartment[period]
  const deptMax = depts[0]?.value ?? 0
  const yearTotal = stats.topItems.reduce((s, r) => s + r.value, 0)
  const trend = stats.thisMonth - stats.lastMonth

  return (
    <section aria-labelledby="ink-stats-title" className="flex flex-col gap-5">
      <div>
        <h2 id="ink-stats-title" className="text-xl font-extrabold text-slate-900">
          إحصائيات خراطيش الأحبار
        </h2>
        <p className="mt-1 text-sm text-slate-500">المخزون والاستهلاك حسب الإدارة والصنف</p>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <MetricCard
          icon={<PackageX className="size-5" />}
          label="أصناف تحت حد الطلب"
          value={stats.lowCount}
          suffix={inks.length ? `/ ${inks.length}` : undefined}
          hint={stats.outCount > 0 ? `منها ${stats.outCount} نفد مخزونها` : 'لا يوجد صنف نافد'}
          loading={loading}
          footer={<Bar value={inks.length - stats.lowCount} max={inks.length} />}
        />
        <MetricCard
          icon={<TrendingUp className="size-5" />}
          label={`خرطوشة صُرفت في ${stats.thisMonthLabel}`}
          value={stats.thisMonth}
          hint={`الشهر الماضي: ${stats.lastMonth}${trend !== 0 ? ` (${trend > 0 ? '+' : ''}${trend})` : ''}`}
          loading={loading}
        />
        <MetricCard
          icon={<Printer className="size-5" />}
          label="متوسط الصرف الشهري"
          value={stats.avgMonthly}
          suffix="خرطوشة"
          hint="آخر 5 أشهر مكتملة"
          loading={loading}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <SoftCard title="أكثر الإدارات استهلاكًا" subtitle="عدد الخراطيش المصروفة • اضغط لعرض الأصناف" className="lg:col-span-3">
          <Segmented
            value={period}
            onChange={(p) => {
              setPeriod(p)
              setOpenDept(null)
            }}
            options={[
              { value: 'month', label: 'آخر 30 يومًا' },
              { value: 'quarter', label: 'آخر 3 أشهر' },
              { value: 'year', label: 'آخر سنة' },
            ]}
          />
          {depts.length === 0 ? (
            <EmptyNote>لا يوجد صرف في هذه الفترة</EmptyNote>
          ) : (
            <ul className="space-y-1.5">
              {depts.map((r) => {
                const open = openDept === r.label
                return (
                  <li key={r.label} className={cx('rounded-lg transition-colors', open ? 'bg-slate-50' : 'hover:bg-slate-50/70')}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenDept(open ? null : r.label)}
                      className="flex w-full items-center gap-3 rounded-lg p-2.5 text-start focus-visible:outline-2 focus-visible:outline-slate-900"
                    >
                      <Avatar name={r.label} />
                      <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex items-center justify-between gap-3">
                          <span className="truncate text-sm font-bold text-slate-800">{r.label}</span>
                          <span className="shrink-0 text-sm font-extrabold text-slate-900 tabular-nums">{r.value}</span>
                        </div>
                        <Bar value={r.value} max={deptMax} />
                      </div>
                      <ChevronDown className={cx('size-4 shrink-0 text-slate-400 transition-transform', open && 'rotate-180')} />
                    </button>
                    {open && (
                      <div className="flex flex-wrap gap-2 px-3 pb-3 ps-16">
                        {r.items.map((k) => (
                          <span key={k.label} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm">
                            {k.label}
                            <span className="rounded-full bg-slate-100 px-1.5 text-slate-700 tabular-nums">{k.value}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </SoftCard>

        <SoftCard title="الصرف الشهري" subtitle="عدد الخراطيش • آخر 6 أشهر" className="lg:col-span-2">
          <MonthlyList rows={stats.monthly} unit="خرطوشة" highlight={stats.thisMonthLabel} />
        </SoftCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <SoftCard title="أصناف تحتاج إعادة طلب" subtitle="تحت حد الطلب أو تكفي أقل من 30 يومًا حسب استهلاك آخر 3 أشهر">
          {stats.reorder.length === 0 ? (
            <EmptyNote>المخزون كافٍ لكل الأصناف</EmptyNote>
          ) : (
            <ul className="max-h-[420px] space-y-1 overflow-y-auto">
              {stats.reorder.map(({ ink, name, printer, cover }) => (
                <li key={ink.id} className="flex items-center gap-3 rounded-lg p-2.5 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">{name}</p>
                    <p className="truncate text-xs text-slate-400">
                      {ink.brand} • {printer}
                    </p>
                  </div>
                  <div className="shrink-0 text-end">
                    <p className="text-sm tabular-nums">
                      <span className={cx('font-extrabold', ink.quantity <= 0 ? 'text-red-700' : 'text-slate-900')}>{ink.quantity}</span>
                      <span className="text-xs text-slate-400"> / حد الطلب {ink.alertThreshold}</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {ink.quantity <= 0 ? 'نفد المخزون' : cover === null ? 'لا صرف مؤخرًا' : `يكفي ~${cover} يوم`}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </SoftCard>

        <SoftCard title="الأصناف والمخزون" subtitle={stockTab === 'top' ? `${yearTotal} خرطوشة صُرفت خلال سنة` : `${stats.stockTotal} خرطوشة في المخزون`}>
          <Segmented
            value={stockTab}
            onChange={setStockTab}
            options={[
              { value: 'top', label: 'الأكثر صرفًا' },
              { value: 'printer', label: 'حسب الطابعة' },
              { value: 'color', label: 'حسب اللون' },
            ]}
          />
          {stockTab === 'top' && <DistributionList rows={stats.topItems} total={yearTotal} empty="لا يوجد صرف خلال سنة" />}
          {stockTab === 'printer' && <DistributionList rows={stats.byPrinter} total={stats.stockTotal} empty="المخزون فارغ" />}
          {stockTab === 'color' && <DistributionList rows={stats.byColor} total={stats.stockTotal} empty="المخزون فارغ" />}
        </SoftCard>
      </div>
    </section>
  )
}
