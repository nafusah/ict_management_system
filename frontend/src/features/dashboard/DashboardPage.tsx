import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpLeft, Droplets, KeyRound, MonitorSmartphone, Printer, ShieldAlert } from 'lucide-react'
import { cx } from '../../shared/components/ui'
import { Skeleton } from '../../shared/components/Skeleton'
import { useAuth, usePermission } from '../../shared/data/auth'
import { useDataLoading, useDevices, useInks, usePrinterTypes, useSubscriptions } from '../../shared/data/store'
import { getSubscriptionStatus, isLowStock } from '../../shared/data/types'
import DeviceStatsSection from './components/DeviceStatsSection'

/** العدد مع المعدود بصيغته العربية الصحيحة: صنف واحد، صنفان، 3 أصناف، 11 صنفًا. */
const countItems = (n: number) =>
  n === 1 ? 'صنف واحد' : n === 2 ? 'صنفان' : n <= 10 ? `${n} أصناف` : `${n} صنفًا`

type Theme = 'violet' | 'blue' | 'teal'

const THEMES: Record<Theme, { bg: string; accent: string; shadow: string }> = {
  violet: {
    bg: 'bg-[linear-gradient(135deg,#5b21b6_0%,#4f46e5_55%,#6d28d9_100%)]',
    accent: 'bg-[radial-gradient(circle_at_35%_35%,#ff4fa3,#e11d74)]',
    shadow: 'shadow-[0_18px_40px_-18px_rgba(79,70,229,0.7)]',
  },
  blue: {
    bg: 'bg-[linear-gradient(135deg,#1d4ed8_0%,#2f74d8_60%,#3b82f6_100%)]',
    accent: 'bg-[radial-gradient(circle_at_35%_35%,#fde68a,#fcc41a)]',
    shadow: 'shadow-[0_18px_40px_-18px_rgba(37,99,235,0.7)]',
  },
  teal: {
    bg: 'bg-[linear-gradient(135deg,#0f766e_0%,#14a38b_60%,#2dd4bf_100%)]',
    accent: 'bg-[radial-gradient(circle_at_35%_35%,#a7f3d0,#34d399)]',
    shadow: 'shadow-[0_18px_40px_-18px_rgba(13,148,136,0.7)]',
  },
}

/** موجة زخرفية خفيفة (مثل بطاقة الرسم البياني في التصميم المرجعي). */
function Wave() {
  return (
    <svg viewBox="0 0 300 90" preserveAspectRatio="none" aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-24 w-full opacity-40">
      <path d="M0 70 C40 60 60 30 100 38 S160 80 200 52 S260 10 300 24" fill="none" stroke="white" strokeWidth="2" />
      <path d="M0 70 C40 60 60 30 100 38 S160 80 200 52 S260 10 300 24 V90 H0 Z" fill="url(#wave-fill)" />
      <defs>
        <linearGradient id="wave-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="white" stopOpacity="0.35" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  )
}

function HeroCard({
  to,
  theme,
  icon,
  label,
  value,
  loading,
  progress,
  progressLabel,
  chips,
  wave,
}: {
  to?: string
  theme: Theme
  icon: ReactNode
  label: string
  value: number
  loading: boolean
  progress?: number
  progressLabel?: ReactNode
  chips?: ReactNode
  wave?: boolean
}) {
  const t = THEMES[theme]
  const content = (
    <>
      {/* الزخارف */}
      <span className="card-orb -top-10 left-10 size-36" />
      <span className="card-orb top-6 left-28 size-24" />
      <span className={cx('pointer-events-none absolute top-5 left-6 size-12 rounded-full opacity-90', t.accent)} />
      {wave && <Wave />}

      <div className="relative flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
          {icon}
        </span>
        <span className="text-[15px] font-bold">{label}</span>
        {to && <ArrowUpLeft className="ms-auto size-5 opacity-0 transition-opacity group-hover:opacity-80" />}
      </div>

      <div className="relative mt-6">
        {loading ? (
          <Skeleton className="h-12 w-28 bg-white/25" />
        ) : (
          <div className="text-5xl leading-none font-extrabold tracking-tight tabular-nums">{value.toLocaleString('en-US')}</div>
        )}
      </div>

      {progress !== undefined && (
        <div className="relative mt-5">
          <div className="h-1.5 overflow-hidden rounded-full bg-white/20">
            <div className="h-full rounded-full bg-white" style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <div className="mt-2 flex items-center justify-between text-xs font-semibold text-white/85">
            <span className="tabular-nums">{Math.round(progress * 100)}%</span>
            <span>{progressLabel}</span>
          </div>
        </div>
      )}

      {chips && <div className="relative mt-4 flex flex-wrap gap-2">{chips}</div>}
    </>
  )

  const cls = cx(
    'group relative block min-h-[220px] overflow-hidden rounded-[22px] p-6 text-white transition-transform duration-300',
    t.bg,
    t.shadow,
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900',
  )

  return to ? (
    <Link to={to} className={cx(cls, 'hover:-translate-y-0.5')}>
      {content}
    </Link>
  ) : (
    <div className={cls}>{content}</div>
  )
}

function Chip({ children, tone = 'glass' }: { children: ReactNode; tone?: 'glass' | 'warn' }) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold',
        tone === 'warn' ? 'bg-signal text-slate-900' : 'bg-white/15 text-white ring-1 ring-white/20 backdrop-blur',
      )}
    >
      {children}
    </span>
  )
}

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'صباح الخير' : 'مساء الخير'
}

export default function Dashboard() {
  const session = useAuth()
  const canDashboardDevices = usePermission('dashboard.devices')
  const canDashboardInks = usePermission('dashboard.inks')
  const canDashboardSubs = usePermission('dashboard.subscriptions')
  const canViewDevices = usePermission(['devices.view', 'devices.manage'])

  const devices = useDevices()
  const inks = useInks()
  const printerTypes = usePrinterTypes()
  const subscriptions = useSubscriptions()
  const dataLoading = useDataLoading()

  const heroCount = Number(canDashboardDevices) + Number(canDashboardInks) + Number(canDashboardSubs)

  const totalCartridges = inks.reduce((s, i) => s + i.quantity, 0)
  const lowItems = inks.filter(isLowStock).length
  const personal = devices.filter((d) => d.classification === 'personal').length
  const dueSubscriptions = subscriptions.filter((s) => {
    const st = getSubscriptionStatus(s)
    return st === 'expiring' || st === 'expired'
  }).length
  const activeSubs = subscriptions.filter((s) => getSubscriptionStatus(s) === 'active').length

  if (heroCount === 0) {
    return (
      <div className="card-soft mx-auto my-12 max-w-md p-8 text-center">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-700">
          <ShieldAlert className="size-6" />
        </div>
        <h1 className="text-lg font-bold text-slate-900">لوحة التحكم</h1>
        <p className="mt-2 text-sm text-slate-500">
          لا توجد أقسام إحصائية مفعّلة لحسابك في لوحة التحكم. يمكنك التنقل عبر القائمة الجانبية إلى الصفحات المصرح لك بها.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-8">
      <header>
        <p className="text-sm font-medium text-slate-500">
          {new Date().toLocaleDateString('ar-LY', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-slate-900 sm:text-3xl">
          {greeting()}، {session?.name?.split(' ')[0] ?? 'مرحباً'}
        </h1>
      </header>

      <section
        aria-label="الملخص"
        className={cx(
          'grid gap-5',
          heroCount === 1 ? 'lg:grid-cols-1' : heroCount === 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-3',
        )}
      >
        {canDashboardDevices && (
          <HeroCard
            to={canViewDevices ? '/devices' : undefined}
            theme="violet"
            icon={<MonitorSmartphone className="size-5" />}
            label="الأجهزة المسجلة"
            value={devices.length}
            loading={dataLoading && devices.length === 0}
            progress={devices.length ? personal / devices.length : 0}
            progressLabel="نسبة الأجهزة الشخصية"
            chips={
              <>
                <Chip>{personal} شخصي</Chip>
                <Chip>{devices.length - personal} جماعي</Chip>
              </>
            }
          />
        )}
        {canDashboardInks && (
          <HeroCard
            to="/inks/printers"
            theme="blue"
            icon={<Droplets className="size-5" />}
            label="خراطيش الحبر في المخزون"
            value={totalCartridges}
            loading={dataLoading && inks.length === 0}
            progress={inks.length ? (inks.length - lowItems) / inks.length : 1}
            progressLabel="أصناف فوق حد الطلب"
            chips={
              <>
                {lowItems > 0 ? <Chip tone="warn">{countItems(lowItems)} تحت حد الطلب</Chip> : <Chip>المخزون سليم</Chip>}
                <Chip>
                  <Printer className="size-3.5" />
                  {printerTypes.length} طابعة
                </Chip>
              </>
            }
          />
        )}
        {canDashboardSubs && (
          <HeroCard
            to="/subscriptions/summary"
            theme="teal"
            icon={<KeyRound className="size-5" />}
            label="الاشتراكات والتراخيص"
            value={subscriptions.length}
            loading={dataLoading && subscriptions.length === 0}
            wave
            chips={
              <>
                <Chip>{activeSubs} سارٍ</Chip>
                {dueSubscriptions === 0 ? (
                  <Chip>لا توجد تجديدات مستحقة</Chip>
                ) : (
                  <Chip tone="warn">{dueSubscriptions} بحاجة للتجديد</Chip>
                )}
              </>
            }
          />
        )}
      </section>

      {canDashboardDevices && <DeviceStatsSection />}
    </div>
  )
}
