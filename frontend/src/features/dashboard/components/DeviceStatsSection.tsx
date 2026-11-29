import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Building2, ChevronDown, ClipboardX, Copy, Users } from 'lucide-react'
import { cx } from '../../../shared/components/ui'
import { Skeleton } from '../../../shared/components/Skeleton'
import { usePermission } from '../../../shared/data/auth'
import { useDataLoading, useDevices, useDeviceTypes, useEmployees } from '../../../shared/data/store'
import { DEVICE_KINDS, DEVICE_LOCATIONS } from '../../../shared/data/types'
import type { Device } from '../../../shared/data/types'

type Row = { label: string; value: number }

const UNSET = 'غير محدد'

/** توزيع مرتب تنازليًا. */
function countBy<T>(items: T[], keyOf: (item: T) => string | undefined | null): Row[] {
  const map = new Map<string, number>()
  for (const item of items) {
    const key = keyOf(item)?.trim() || UNSET
    map.set(key, (map.get(key) ?? 0) + 1)
  }
  return Array.from(map, ([label, value]) => ({ label, value })).sort(
    (a, b) => b.value - a.value || a.label.localeCompare(b.label, 'ar'),
  )
}

/* ───────────────────────── عناصر التصميم ───────────────────────── */

const AVATAR_TONES = [
  'bg-indigo-50 text-indigo-700',
  'bg-sky-50 text-sky-700',
  'bg-teal-50 text-teal-700',
  'bg-amber-50 text-amber-700',
  'bg-rose-50 text-rose-700',
  'bg-violet-50 text-violet-700',
]

function initials(name: string) {
  const parts = name
    .replace(/^(إدارة|ادارة|قسم)\s+/, '')
    .trim()
    .split(/\s+/)
    .filter((w) => w && w !== 'و')
    .map((w) => (w.length > 3 && w.startsWith('ال') ? w.slice(2) : w.replace(/^و(ال)?/, (m) => (w.length > 4 ? '' : m))))
  return (parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')
}

function toneOf(name: string) {
  let h = 0
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return AVATAR_TONES[h % AVATAR_TONES.length]
}

/** مربع الأحرف الأولى (مثل قائمة Transactions في التصميم المرجعي). */
function Avatar({ name, size = 'md', ring }: { name: string; size?: 'sm' | 'md'; ring?: boolean }) {
  return (
    <span
      title={name}
      className={cx(
        'inline-flex shrink-0 items-center justify-center font-bold',
        size === 'sm' ? 'size-8 rounded-full text-[11px]' : 'size-10 rounded-xl text-xs',
        ring && 'ring-2 ring-white',
        toneOf(name),
      )}
    >
      {initials(name)}
    </span>
  )
}

function AvatarStack({ names, max = 3 }: { names: string[]; max?: number }) {
  const shown = names.slice(0, max)
  const rest = names.length - shown.length
  return (
    <div className="flex -space-x-2 space-x-reverse">
      {shown.map((n) => (
        <Avatar key={n} name={n} size="sm" ring />
      ))}
      {rest > 0 && (
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-teal-500 text-[11px] font-bold text-white ring-2 ring-white">
          +{rest}
        </span>
      )}
    </div>
  )
}

function SoftCard({
  title,
  subtitle,
  action,
  children,
  className,
}: {
  title?: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={cx('card-soft p-6', className)}>
      {title && (
        <header className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-[17px] font-bold text-slate-900">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  )
}

/** بطاقة رقم كبير مع خلفية ملوّنة ناعمة (مثل بطاقات Profit / Debt). */
function MetricCard({
  icon,
  label,
  value,
  suffix,
  hint,
  tint,
  loading,
  footer,
}: {
  icon: ReactNode
  label: string
  value: number
  suffix?: string
  hint?: string
  tint: 'indigo' | 'amber' | 'rose'
  loading: boolean
  footer?: ReactNode
}) {
  const tints = {
    indigo: 'from-indigo-50/80 to-white text-indigo-600',
    amber: 'from-amber-50/90 to-white text-amber-600',
    rose: 'from-rose-50/80 to-white text-rose-600',
  }
  return (
    <div className={cx('card-soft relative flex min-h-[176px] flex-col overflow-hidden bg-gradient-to-br p-6', tints[tint])}>
      <span className="pointer-events-none absolute -top-8 -left-8 size-28 rounded-full bg-current opacity-[0.06]" />
      <div className="flex items-start justify-between">
        <div>
          {loading ? (
            <Skeleton className="h-9 w-16" />
          ) : (
            <p className="text-4xl leading-none font-extrabold tracking-tight text-slate-900 tabular-nums">
              {value}
              {suffix && <span className="ms-1 text-sm font-semibold text-slate-400">{suffix}</span>}
            </p>
          )}
          <p className="mt-2 text-sm font-bold text-slate-700">{label}</p>
          {hint && <p className="mt-0.5 text-xs text-slate-400">{hint}</p>}
        </div>
        <span className="flex size-10 items-center justify-center rounded-xl bg-white shadow-sm">{icon}</span>
      </div>
      {footer && <div className="mt-auto pt-4">{footer}</div>}
    </div>
  )
}

function Bar({ value, max, tone = 'bg-indigo-500' }: { value: number; max: number; tone?: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
      <div className={cx('h-full rounded-full transition-[width] duration-500', tone)} style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </div>
  )
}

function DistributionList({ rows, total, empty = 'لا توجد بيانات' }: { rows: Row[]; total: number; empty?: string }) {
  if (rows.length === 0) return <p className="py-8 text-center text-sm text-slate-400">{empty}</p>
  const max = rows[0].value
  return (
    <ul className="space-y-4">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
            <span className="truncate font-medium text-slate-700">{r.label}</span>
            <span className="shrink-0 tabular-nums">
              <span className="font-bold text-slate-900">{r.value}</span>
              <span className="ms-2 text-xs text-slate-400">{total ? Math.round((r.value / total) * 100) : 0}%</span>
            </span>
          </div>
          <Bar value={r.value} max={max} />
        </li>
      ))}
    </ul>
  )
}

/** مبدّل تبويبات بشكل الكبسولة (مثل Paid / Received). */
function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div role="tablist" className="mb-5 flex rounded-2xl bg-slate-100/80 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'flex-1 rounded-xl px-3 py-1.5 text-xs font-bold transition-all',
            value === o.value ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/* ───────────────────────── القسم ───────────────────────── */

/** قسم إحصائيات الأجهزة في لوحة التحكم (صلاحية dashboard.devices). */
export default function DeviceStatsSection() {
  const devices = useDevices()
  const deviceTypes = useDeviceTypes()
  const employees = useEmployees()
  const loading = useDataLoading() && devices.length === 0
  const canOpenDevice = usePermission(['devices.view', 'devices.manage'])
  const [openDept, setOpenDept] = useState<string | null>(null)
  const [distTab, setDistTab] = useState<'kind' | 'brand' | 'location'>('kind')
  const [showAllDepts, setShowAllDepts] = useState(false)
  const PER_EMPLOYEE_LIMIT = 8

  const kindLabel = useMemo(() => {
    const map = Object.fromEntries(deviceTypes.map((t) => [t.id, t.label]))
    return (id: string) => map[id] ?? DEVICE_KINDS[id as keyof typeof DEVICE_KINDS]?.label ?? id
  }, [deviceTypes])

  const stats = useMemo(() => {
    const byDepartment = countBy(devices, (d) => d.department).map((r) => ({
      ...r,
      kinds: countBy(
        devices.filter((d) => (d.department?.trim() || UNSET) === r.label),
        (d) => kindLabel(d.kind),
      ),
    }))

    const byKind = countBy(devices, (d) => kindLabel(d.kind))
    const byBrand = countBy(devices, (d) => d.brand)

    const locationOf = (d: Device) => (d.location ? DEVICE_LOCATIONS[d.location]?.hint ?? d.location : UNSET)
    const byLocation = countBy(devices, locationOf).map((r) => ({
      ...r,
      floors: countBy(
        devices.filter((d) => locationOf(d) === r.label),
        (d) => (d.floor?.trim() ? `الطابق ${d.floor.trim()}` : 'طابق غير محدد'),
      ),
    }))

    const staffByDept = new Map<string, number>()
    for (const e of employees) {
      const k = e.department?.trim() || UNSET
      staffByDept.set(k, (staffByDept.get(k) ?? 0) + 1)
    }
    const deptNames = new Set<string>([...byDepartment.map((r) => r.label), ...staffByDept.keys()])
    const perEmployee = Array.from(deptNames)
      .map((dept) => {
        const list = devices.filter((d) => (d.department?.trim() || UNSET) === dept)
        const staff = staffByDept.get(dept) ?? 0
        const holders = new Set(list.map((d) => d.employee?.trim()).filter(Boolean)).size
        return {
          dept,
          staff,
          devices: list.length,
          personal: list.filter((d) => d.classification === 'personal').length,
          ratio: staff ? list.length / staff : null,
          withoutDevice: Math.max(0, staff - holders),
        }
      })
      .filter((r) => r.devices > 0 || r.staff > 0)
      .sort((a, b) => (b.ratio ?? -1) - (a.ratio ?? -1))

    const groups = new Map<string, Device[]>()
    for (const d of devices) {
      const emp = d.employee?.trim()
      if (!emp) continue
      const key = `${emp}|${d.kind}`
      groups.set(key, [...(groups.get(key) ?? []), d])
    }
    const duplicates = Array.from(groups.values())
      .filter((list) => list.length > 1)
      .map((list) => ({ employee: list[0].employee.trim(), department: list[0].department, kind: kindLabel(list[0].kind), list }))
      .sort((a, b) => b.list.length - a.list.length || a.employee.localeCompare(b.employee, 'ar'))

    const incomplete = devices
      .map((d) => {
        const missing: string[] = []
        if (!d.serialNumber?.trim()) missing.push('الرقم التسلسلي')
        if (!d.location) missing.push('الموقع')
        if (!d.floor?.trim()) missing.push('الطابق')
        if (!d.officeNumber?.trim()) missing.push('رقم المكتب')
        return { device: d, missing }
      })
      .filter((r) => r.missing.length > 0)
      .sort((a, b) => b.missing.length - a.missing.length)

    return { byDepartment, byKind, byBrand, byLocation, perEmployee, duplicates, incomplete }
  }, [devices, employees, kindLabel])

  const deviceName = (d: Device) =>
    canOpenDevice ? (
      <Link to={`/devices/${d.id}`} className="font-bold text-slate-900 hover:text-indigo-600">
        {d.name}
      </Link>
    ) : (
      <span className="font-bold text-slate-900">{d.name}</span>
    )

  const realDepts = stats.byDepartment.filter((r) => r.label !== UNSET)
  const dupEmployees = Array.from(new Set(stats.duplicates.map((d) => d.employee)))
  const deptMax = stats.byDepartment[0]?.value ?? 0

  return (
    <section aria-labelledby="device-stats-title" className="flex flex-col gap-5">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h2 id="device-stats-title" className="text-xl font-extrabold text-slate-900">
            إحصائيات الأجهزة
          </h2>
          <p className="mt-1 text-sm text-slate-500">التوزيع على الإدارات والأنواع والمواقع، ومؤشرات النقص والتكرار والبيانات غير المكتملة.</p>
        </div>
      </div>

      {/* المؤشرات السريعة */}
      <div className="grid gap-5 sm:grid-cols-3">
        <MetricCard
          icon={<Building2 className="size-5" />}
          tint="indigo"
          label="إدارات لديها أجهزة"
          value={realDepts.length}
          hint={realDepts[0] ? `الأعلى: ${realDepts[0].label}` : undefined}
          loading={loading}
          footer={<AvatarStack names={realDepts.map((d) => d.label)} />}
        />
        <MetricCard
          icon={<Copy className="size-5" />}
          tint="amber"
          label="موظفون بأجهزة مكررة"
          value={dupEmployees.length}
          hint="أكثر من جهاز من نفس النوع"
          loading={loading}
          footer={dupEmployees.length > 0 ? <AvatarStack names={dupEmployees} /> : <span className="text-xs font-semibold text-emerald-600">لا يوجد تكرار</span>}
        />
        <MetricCard
          icon={<ClipboardX className="size-5" />}
          tint="rose"
          label="أجهزة بيانات ناقصة"
          value={stats.incomplete.length}
          suffix={devices.length ? `/ ${devices.length}` : undefined}
          hint="تسلسلي أو موقع أو طابق أو مكتب"
          loading={loading}
          footer={<Bar value={devices.length - stats.incomplete.length} max={devices.length} tone="bg-rose-400" />}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        {/* أكثر الإدارات أجهزة */}
        <SoftCard
          title="أكثر الإدارات أجهزة"
          subtitle={`${stats.byDepartment.length} إدارة • اضغط لعرض الأنواع`}
          className="lg:col-span-3"
        >
          {stats.byDepartment.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">لا توجد أجهزة</p>
          ) : (
            <ul className="space-y-1.5">
              {stats.byDepartment.map((r) => {
                const open = openDept === r.label
                return (
                  <li key={r.label} className={cx('rounded-2xl transition-colors', open ? 'bg-slate-50' : 'hover:bg-slate-50/70')}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenDept(open ? null : r.label)}
                      className="flex w-full items-center gap-3 rounded-2xl p-2.5 text-start focus-visible:outline-2 focus-visible:outline-indigo-500"
                    >
                      <Avatar name={r.label} />
                      <div className="min-w-0 flex-1">
                        <div className="mb-1.5 flex items-center justify-between gap-3">
                          <span className="truncate text-sm font-bold text-slate-800">{r.label}</span>
                          <span className="shrink-0 text-sm font-extrabold text-indigo-600 tabular-nums">{r.value}</span>
                        </div>
                        <Bar value={r.value} max={deptMax} />
                      </div>
                      <ChevronDown className={cx('size-4 shrink-0 text-slate-400 transition-transform', open && 'rotate-180')} />
                    </button>
                    {open && (
                      <div className="flex flex-wrap gap-2 px-3 pb-3 ps-16">
                        {r.kinds.map((k) => (
                          <span key={k.label} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 shadow-sm">
                            {k.label}
                            <span className="rounded-full bg-indigo-50 px-1.5 text-indigo-600 tabular-nums">{k.value}</span>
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

        {/* التوزيعات بتبويبات */}
        <SoftCard title="توزيع الأجهزة" subtitle={`${devices.length} جهاز`} className="lg:col-span-2">
          <Segmented
            value={distTab}
            onChange={setDistTab}
            options={[
              { value: 'kind', label: 'النوع' },
              { value: 'brand', label: 'الماركة' },
              { value: 'location', label: 'الموقع' },
            ]}
          />
          {distTab === 'kind' && <DistributionList rows={stats.byKind} total={devices.length} />}
          {distTab === 'brand' && <DistributionList rows={stats.byBrand} total={devices.length} />}
          {distTab === 'location' &&
            (stats.byLocation.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-400">لا توجد بيانات</p>
            ) : (
              <div className="space-y-5">
                {stats.byLocation.map((loc) => (
                  <div key={loc.label}>
                    <div className="mb-1.5 flex items-center justify-between text-sm">
                      <span className="font-bold text-slate-800">{loc.label}</span>
                      <span className="font-extrabold text-indigo-600 tabular-nums">{loc.value}</span>
                    </div>
                    <Bar value={loc.value} max={stats.byLocation[0].value} />
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {loc.floors.map((f) => (
                        <span key={f.label} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          {f.label} • {f.value}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            ))}
        </SoftCard>
      </div>

      {/* الأجهزة مقابل الموظفين */}
      <SoftCard
        title="الأجهزة مقابل عدد الموظفين"
        subtitle="أقل من جهاز لكل موظف = نقص • أكثر من 3 = فائض محتمل"
        action={
          <span className="flex size-10 items-center justify-center rounded-xl bg-slate-50 text-slate-500">
            <Users className="size-5" />
          </span>
        }
      >
        {stats.perEmployee.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">لا توجد بيانات</p>
        ) : (
          <div className="-mx-2 overflow-x-auto">
            <table className="w-full min-w-[620px] border-separate border-spacing-y-1.5 text-sm">
              <thead>
                <tr className="text-right text-[11px] font-semibold text-slate-400">
                  <th className="px-3 pb-1">الإدارة</th>
                  <th className="px-3 pb-1">الموظفون</th>
                  <th className="px-3 pb-1">الأجهزة</th>
                  <th className="px-3 pb-1">شخصي</th>
                  <th className="px-3 pb-1">جهاز / موظف</th>
                  <th className="px-3 pb-1">بلا أجهزة</th>
                </tr>
              </thead>
              <tbody>
                {(showAllDepts ? stats.perEmployee : stats.perEmployee.slice(0, PER_EMPLOYEE_LIMIT)).map((r) => (
                  <tr key={r.dept} className="bg-slate-50/70 transition-colors hover:bg-slate-100/70">
                    <td className="rounded-s-2xl px-3 py-2.5">
                      <span className="flex items-center gap-3">
                        <Avatar name={r.dept} size="sm" />
                        <span className="font-bold text-slate-800">{r.dept}</span>
                      </span>
                    </td>
                    <td className="px-3 py-2.5 tabular-nums text-slate-600">{r.staff}</td>
                    <td className="px-3 py-2.5 font-bold tabular-nums text-slate-900">{r.devices}</td>
                    <td className="px-3 py-2.5 tabular-nums text-slate-600">{r.personal}</td>
                    <td className="px-3 py-2.5">
                      {r.ratio === null ? (
                        <span className="text-xs text-slate-400">لا موظفون مسجلون</span>
                      ) : (
                        <span
                          className={cx(
                            'inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums',
                            r.ratio < 1
                              ? 'bg-rose-100 text-rose-700'
                              : r.ratio > 3
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-700',
                          )}
                        >
                          {r.ratio.toFixed(1)}
                          {r.ratio < 1 ? ' • نقص' : r.ratio > 3 ? ' • فائض' : ''}
                        </span>
                      )}
                    </td>
                    <td className="rounded-e-2xl px-3 py-2.5 tabular-nums">
                      {r.withoutDevice > 0 ? <span className="font-bold text-rose-600">{r.withoutDevice}</span> : <span className="text-slate-400">0</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {stats.perEmployee.length > PER_EMPLOYEE_LIMIT && (
              <div className="mt-3 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllDepts((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-4 py-1.5 text-xs font-bold text-indigo-600 transition-colors hover:bg-indigo-100"
                >
                  {showAllDepts ? 'عرض أقل' : `عرض كل الإدارات (${stats.perEmployee.length})`}
                  <ChevronDown className={cx('size-3.5 transition-transform', showAllDepts && 'rotate-180')} />
                </button>
              </div>
            )}
          </div>
        )}
      </SoftCard>

      <div className="grid gap-5 xl:grid-cols-2">
        {/* أجهزة مكررة */}
        <SoftCard title="أجهزة مكررة لنفس الموظف" subtitle={`${stats.duplicates.length} حالة للمراجعة`}>
          {stats.duplicates.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">لا يوجد تكرار 👍</p>
          ) : (
            <ul className="space-y-1">
              {stats.duplicates.map((r) => (
                <li key={`${r.employee}-${r.kind}`} className="flex items-start gap-3 rounded-2xl p-2.5 hover:bg-slate-50">
                  <Avatar name={r.employee} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">{r.employee}</p>
                    <p className="truncate text-xs text-slate-400">{r.department}</p>
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
                      {r.list.map((d) => (
                        <span key={d.id}>{deviceName(d)}</span>
                      ))}
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold text-amber-600">
                    {r.list.length} × {r.kind}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </SoftCard>

        {/* بيانات ناقصة */}
        <SoftCard title="أجهزة بياناتها ناقصة" subtitle="أكمل البيانات ليسهل تتبع الأجهزة">
          {stats.incomplete.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">كل البيانات مكتملة 👍</p>
          ) : (
            <ul className="max-h-[420px] space-y-1 overflow-y-auto">
              {stats.incomplete.map(({ device, missing }) => (
                <li key={device.id} className="flex items-start gap-3 rounded-2xl p-2.5 hover:bg-slate-50">
                  <Avatar name={kindLabel(device.kind)} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{deviceName(device)}</p>
                    <p className="truncate text-xs text-slate-400">
                      {kindLabel(device.kind)} • {device.department || UNSET}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {missing.map((m) => (
                        <span key={m} className="rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-600">
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold text-rose-500 tabular-nums">{missing.length}</span>
                </li>
              ))}
            </ul>
          )}
        </SoftCard>
      </div>
    </section>
  )
}
