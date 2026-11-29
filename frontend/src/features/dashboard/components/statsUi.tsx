import type { ReactNode } from 'react'
import { cx } from '../../../shared/components/ui'
import { Skeleton } from '../../../shared/components/Skeleton'
import type { Row } from './statsUtils'

/* عناصر مشتركة بين أقسام إحصائيات لوحة التحكم (الأجهزة، الأحبار، الاشتراكات). */
/** قائمة شهرية بأعمدة أفقية بالترتيب الزمني. */
export function MonthlyList({ rows, unit, highlight }: { rows: Row[]; unit?: string; highlight?: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value))
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-3 text-sm">
          <span className={cx('truncate', r.label === highlight ? 'font-bold text-slate-900' : 'text-slate-500')}>{r.label}</span>
          <Bar value={r.value} max={max} tone={r.label === highlight ? 'bg-cobalt' : 'bg-slate-300'} />
          <span className="text-end font-bold text-slate-900 tabular-nums" title={unit}>
            {r.value}
          </span>
        </li>
      ))}
    </ul>
  )
}

/** حالة فارغة موحّدة. */
export const EmptyNote = ({ children }: { children: ReactNode }) => (
  <p className="py-8 text-center text-sm text-slate-400">{children}</p>
)

/* ───────────────────────── عناصر التصميم ───────────────────────── */

const AVATAR_TONE = 'bg-slate-100 text-slate-600'

function initials(name: string) {
  const parts = name
    .replace(/^(إدارة|ادارة|قسم)\s+/, '')
    .trim()
    .split(/\s+/)
    .filter((w) => w && w !== 'و')
    .map((w) => (w.length > 3 && w.startsWith('ال') ? w.slice(2) : w.replace(/^و(ال)?/, (m) => (w.length > 4 ? '' : m))))
  return (parts[0]?.[0] ?? '?') + (parts[1]?.[0] ?? '')
}


/** مربع الأحرف الأولى (مثل قائمة Transactions في التصميم المرجعي). */
export function Avatar({ name, size = 'md', ring }: { name: string; size?: 'sm' | 'md'; ring?: boolean }) {
  return (
    <span
      title={name}
      className={cx(
        'inline-flex shrink-0 items-center justify-center font-bold',
        size === 'sm' ? 'size-8 rounded-full text-xs' : 'size-10 rounded-xl text-xs',
        ring && 'ring-2 ring-white',
        AVATAR_TONE,
      )}
    >
      {initials(name)}
    </span>
  )
}

export function AvatarStack({ names, max = 3 }: { names: string[]; max?: number }) {
  const shown = names.slice(0, max)
  const rest = names.length - shown.length
  return (
    <div className="flex -space-x-2 space-x-reverse">
      {shown.map((n) => (
        <Avatar key={n} name={n} size="sm" ring />
      ))}
      {rest > 0 && (
        <span className="inline-flex size-8 items-center justify-center rounded-full bg-slate-200 text-xs font-bold text-slate-600 ring-2 ring-white">
          +{rest}
        </span>
      )}
    </div>
  )
}

export function SoftCard({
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
    <section className={cx('card-soft min-w-0 p-6', className)}>
      {title && (
        <header className="mb-5 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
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
export function MetricCard({
  icon,
  label,
  value,
  suffix,
  hint,
  loading,
  footer,
}: {
  icon: ReactNode
  label: string
  value: number
  suffix?: string
  hint?: string
  loading: boolean
  footer?: ReactNode
}) {
  return (
    <div className="card-soft flex min-h-[168px] min-w-0 flex-col p-6">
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
        <span className="flex size-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600">{icon}</span>
      </div>
      {footer && <div className="mt-auto pt-4">{footer}</div>}
    </div>
  )
}

export function Bar({ value, max, tone = 'bg-cobalt' }: { value: number; max: number; tone?: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100">
      <div className={cx('h-full rounded-full transition-[width] duration-500', tone)} style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
    </div>
  )
}

export function DistributionList({ rows, total, empty = 'لا توجد بيانات' }: { rows: Row[]; total: number; empty?: string }) {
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
export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div role="tablist" className="mb-5 flex rounded-lg bg-slate-100/80 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            'h-8 flex-1 rounded-md px-3 text-xs font-bold transition-colors pointer-coarse:h-11',
            value === o.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400 hover:text-slate-600',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
