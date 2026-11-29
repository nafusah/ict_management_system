import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown } from 'lucide-react'
import { PageHeader, Pill, cx } from '../../shared/components/ui'
import { Skeleton } from '../../shared/components/Skeleton'
import { usePermission } from '../../shared/data/auth'
import { useDataLoading, useDevices, useDeviceTypes, useEmployees } from '../../shared/data/store'
import { DEVICE_KINDS, DEVICE_LOCATIONS } from '../../shared/data/types'
import type { Device } from '../../shared/data/types'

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

function StatCard({
  label,
  value,
  note,
  tone = 'slate',
  loading,
}: {
  label: string
  value: number
  note?: ReactNode
  tone?: 'slate' | 'amber' | 'red'
  loading: boolean
}) {
  const tones = {
    slate: 'border-slate-200',
    amber: 'border-amber-300 bg-amber-50/60',
    red: 'border-red-200 bg-red-50/50',
  }
  return (
    <div className={cx('rounded-xl border bg-white p-5', tones[tone])}>
      <p className="text-sm font-medium text-slate-500">{label}</p>
      {loading ? (
        <Skeleton className="mt-2 h-9 w-20" />
      ) : (
        <p className="mt-1 text-4xl leading-tight font-extrabold tabular-nums text-slate-900">{value}</p>
      )}
      {note && <div className="mt-1 text-xs text-slate-500">{note}</div>}
    </div>
  )
}

function Card({ title, hint, children, className }: { title: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <section className={cx('rounded-xl border border-slate-200 bg-white', className)}>
      <header className="border-b border-slate-100 px-5 py-3.5">
        <h2 className="text-base font-bold text-slate-900">{title}</h2>
        {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      </header>
      <div className="p-5">{children}</div>
    </section>
  )
}

function Bar({ label, value, max, total, sub }: { label: string; value: number; max: number; total: number; sub?: boolean }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-3 text-sm">
        <span className={cx('truncate', sub ? 'text-slate-600' : 'font-medium text-slate-800')}>{label}</span>
        <span className="shrink-0 tabular-nums">
          <span className="font-bold text-slate-900">{value}</span>
          <span className="ms-2 text-xs text-slate-400">{total ? Math.round((value / total) * 100) : 0}%</span>
        </span>
      </div>
      <div className={cx('overflow-hidden rounded-full bg-slate-100', sub ? 'h-1.5' : 'h-2.5')}>
        <div
          className={cx('h-full rounded-full', sub ? 'bg-cobalt/60' : 'bg-signal')}
          style={{ width: `${max ? (value / max) * 100 : 0}%` }}
        />
      </div>
    </div>
  )
}

function Bars({ rows, empty = 'لا توجد بيانات' }: { rows: Row[]; empty?: string }) {
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-slate-400">{empty}</p>
  const max = Math.max(...rows.map((r) => r.value))
  const total = rows.reduce((s, r) => s + r.value, 0)
  return (
    <div className="space-y-3">
      {rows.map((r) => (
        <Bar key={r.label} {...r} max={max} total={total} />
      ))}
    </div>
  )
}

function Table({ headers, children, empty }: { headers: string[]; children: ReactNode[]; empty: string }) {
  if (children.length === 0) return <p className="py-6 text-center text-sm text-slate-400">{empty}</p>
  return (
    <div className="-mx-5 overflow-x-auto">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-y border-slate-100 bg-slate-50 text-right text-xs font-semibold text-slate-600">
            {headers.map((h) => (
              <th key={h} className="px-5 py-2.5">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  )
}

export default function DeviceStatsPage() {
  const devices = useDevices()
  const deviceTypes = useDeviceTypes()
  const employees = useEmployees()
  const loading = useDataLoading() && devices.length === 0
  const canOpenDevice = usePermission(['devices.view', 'devices.manage'])
  const [openDept, setOpenDept] = useState<string | null>(null)

  const kindLabel = useMemo(() => {
    const map = Object.fromEntries(deviceTypes.map((t) => [t.id, t.label]))
    return (id: string) => map[id] ?? DEVICE_KINDS[id as keyof typeof DEVICE_KINDS]?.label ?? id
  }, [deviceTypes])

  const stats = useMemo(() => {
    const personal = devices.filter((d) => d.classification === 'personal').length

    // 5) الإدارات + أنواع الأجهزة داخل كل إدارة
    const byDepartment = countBy(devices, (d) => d.department).map((r) => ({
      ...r,
      kinds: countBy(
        devices.filter((d) => (d.department?.trim() || UNSET) === r.label),
        (d) => kindLabel(d.kind),
      ),
    }))

    // 6 و 7
    const byKind = countBy(devices, (d) => kindLabel(d.kind))
    const byBrand = countBy(devices, (d) => d.brand)

    // 8) الموقع ثم الطابق
    const byLocation = countBy(devices, (d) => (d.location ? DEVICE_LOCATIONS[d.location]?.hint ?? d.location : null)).map(
      (r) => ({
        ...r,
        floors: countBy(
          devices.filter((d) => (d.location ? DEVICE_LOCATIONS[d.location]?.hint ?? d.location : UNSET) === r.label),
          (d) => (d.floor?.trim() ? `الطابق ${d.floor.trim()}` : 'طابق غير محدد'),
        ),
      }),
    )

    // 9) الأجهزة مقابل الموظفين في كل إدارة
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

    // 10) موظف لديه أكثر من جهاز من نفس النوع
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

    // 11) بيانات ناقصة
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

    return { personal, byDepartment, byKind, byBrand, byLocation, perEmployee, duplicates, incomplete }
  }, [devices, employees, kindLabel])

  const deviceName = (d: Device) =>
    canOpenDevice ? (
      <Link to={`/devices/${d.id}`} className="font-medium text-cobalt hover:underline">
        {d.name}
      </Link>
    ) : (
      <span className="font-medium">{d.name}</span>
    )

  const deptMax = Math.max(0, ...stats.byDepartment.map((r) => r.value))

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="إحصائيات الأجهزة"
        description="توزيع الأجهزة على الإدارات والأنواع والمواقع، مع مؤشرات تساعد في اكتشاف النقص والتكرار والبيانات غير المكتملة."
      />

      {/* 1) الأرقام السريعة */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="إجمالي الأجهزة"
          value={devices.length}
          loading={loading}
          note={`${stats.personal} شخصي • ${devices.length - stats.personal} جماعي`}
        />
        <StatCard
          label="إدارات لديها أجهزة"
          value={stats.byDepartment.filter((r) => r.label !== UNSET).length}
          loading={loading}
          note={stats.byDepartment[0] ? `الأعلى: ${stats.byDepartment[0].label}` : undefined}
        />
        <StatCard
          label="موظفون بأجهزة مكررة"
          value={new Set(stats.duplicates.map((d) => d.employee)).size}
          loading={loading}
          tone={stats.duplicates.length ? 'amber' : 'slate'}
          note="أكثر من جهاز من نفس النوع"
        />
        <StatCard
          label="أجهزة بيانات ناقصة"
          value={stats.incomplete.length}
          loading={loading}
          tone={stats.incomplete.length ? 'red' : 'slate'}
          note="تسلسلي أو موقع أو طابق أو مكتب"
        />
      </section>

      {/* 5) أكثر الإدارات أجهزة */}
      <Card title="أكثر الإدارات أجهزة" hint="اضغط على أي إدارة لعرض توزيع أنواع الأجهزة فيها.">
        {stats.byDepartment.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">لا توجد أجهزة</p>
        ) : (
          <ul className="space-y-1">
            {stats.byDepartment.map((r) => {
              const open = openDept === r.label
              return (
                <li key={r.label} className={cx('rounded-lg', open && 'bg-slate-50')}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenDept(open ? null : r.label)}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-start hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-slate-900"
                  >
                    <ChevronDown className={cx('size-4 shrink-0 text-slate-400 transition-transform', open && 'rotate-180')} />
                    <div className="min-w-0 flex-1">
                      <Bar label={r.label} value={r.value} max={deptMax} total={devices.length} />
                    </div>
                  </button>
                  {open && (
                    <div className="space-y-2.5 px-3 pt-1 pb-4 ps-10">
                      {r.kinds.map((k) => (
                        <Bar key={k.label} {...k} max={r.kinds[0]?.value ?? 0} total={r.value} sub />
                      ))}
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      {/* 6، 7، 8 */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="حسب نوع الجهاز">
          <Bars rows={stats.byKind} />
        </Card>
        <Card title="حسب الماركة">
          <Bars rows={stats.byBrand} />
        </Card>
        <Card title="حسب الموقع والطابق">
          {stats.byLocation.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">لا توجد بيانات</p>
          ) : (
            <div className="space-y-5">
              {stats.byLocation.map((loc) => (
                <div key={loc.label}>
                  <Bar
                    label={loc.label}
                    value={loc.value}
                    max={stats.byLocation[0].value}
                    total={devices.length}
                  />
                  <div className="mt-2.5 space-y-2 border-s-2 border-slate-100 ps-3">
                    {loc.floors.map((f) => (
                      <Bar key={f.label} {...f} max={loc.floors[0].value} total={loc.value} sub />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* 9) الأجهزة لكل موظف */}
      <Card
        title="الأجهزة مقابل عدد الموظفين في كل إدارة"
        hint="المعدل أقل من 1 يعني أن بعض الموظفين بلا أجهزة (نقص)، وأعلى من 3 قد يشير لفائض يستحق المراجعة."
      >
        <Table
          headers={['الإدارة', 'الموظفون', 'الأجهزة', 'منها شخصي', 'جهاز لكل موظف', 'موظفون بلا أجهزة']}
          empty="لا توجد بيانات"
        >
          {stats.perEmployee.map((r) => (
            <tr key={r.dept}>
              <td className="px-5 py-2.5 font-medium text-slate-800">{r.dept}</td>
              <td className="px-5 py-2.5 tabular-nums">{r.staff}</td>
              <td className="px-5 py-2.5 tabular-nums">{r.devices}</td>
              <td className="px-5 py-2.5 tabular-nums">{r.personal}</td>
              <td className="px-5 py-2.5">
                {r.ratio === null ? (
                  <span className="text-xs text-slate-400">لا يوجد موظفون مسجلون</span>
                ) : (
                  <span className="inline-flex items-center gap-2">
                    <span className="font-bold tabular-nums">{r.ratio.toFixed(1)}</span>
                    {r.ratio < 1 && <Pill tone="red">نقص</Pill>}
                    {r.ratio > 3 && <Pill tone="amber">فائض محتمل</Pill>}
                  </span>
                )}
              </td>
              <td className="px-5 py-2.5 tabular-nums">
                {r.withoutDevice > 0 ? <span className="font-semibold text-red-700">{r.withoutDevice}</span> : '0'}
              </td>
            </tr>
          ))}
        </Table>
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* 10) أجهزة مكررة */}
        <Card title="موظفون لديهم أكثر من جهاز من نفس النوع" hint="للمراجعة: قد تكون عهدة زائدة أو جهاز لم يُسجَّل إرجاعه.">
          <Table headers={['الموظف', 'الإدارة', 'النوع', 'الأجهزة']} empty="لا يوجد تكرار 👍">
            {stats.duplicates.map((r) => (
              <tr key={`${r.employee}-${r.kind}`} className="align-top">
                <td className="px-5 py-2.5 font-medium text-slate-800">{r.employee}</td>
                <td className="px-5 py-2.5 text-slate-600">{r.department}</td>
                <td className="px-5 py-2.5">
                  <Pill tone="amber">
                    {r.list.length} × {r.kind}
                  </Pill>
                </td>
                <td className="px-5 py-2.5">
                  <ul className="space-y-0.5">
                    {r.list.map((d) => (
                      <li key={d.id}>{deviceName(d)}</li>
                    ))}
                  </ul>
                </td>
              </tr>
            ))}
          </Table>
        </Card>

        {/* 11) بيانات ناقصة */}
        <Card title="أجهزة بياناتها ناقصة" hint="أكمل هذه البيانات ليسهل تتبع الأجهزة والوصول إليها.">
          <Table headers={['الجهاز', 'الإدارة', 'البيانات الناقصة']} empty="كل البيانات مكتملة 👍">
            {stats.incomplete.map(({ device, missing }) => (
              <tr key={device.id} className="align-top">
                <td className="px-5 py-2.5">
                  {deviceName(device)}
                  <div className="text-xs text-slate-500">{kindLabel(device.kind)}</div>
                </td>
                <td className="px-5 py-2.5 text-slate-600">{device.department || UNSET}</td>
                <td className="px-5 py-2.5">
                  <div className="flex flex-wrap gap-1">
                    {missing.map((m) => (
                      <span key={m} className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
                        {m}
                      </span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </Table>
        </Card>
      </div>
    </div>
  )
}
