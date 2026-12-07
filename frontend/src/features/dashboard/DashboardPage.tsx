import { useMemo } from 'react'
import {
  Building2,
  CalendarClock,
  CalendarX,
  ClipboardCheck,
  ClockAlert,
  Mountain,
  PackageMinus,
  Printer,
  ShieldAlert,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react'
import { Illustrations } from '../../shared/components/illustrationSvgs'
import { cx } from '../../shared/lib/cx'
import { usePermission } from '../../shared/data/auth'
import {
  useDataLoading,
  useDevices,
  useInkDispenses,
  useInks,
  useInkVouchers,
  usePrinterTypes,
  useSubscriptions,
} from '../../shared/data/store'
import { getSubscriptionStatus, isLowStock, type Device } from '../../shared/data/types'
import { StatusHeroCard, type HeroTone } from './components/StatusHeroCard'
import DeviceStatsSection from './components/DeviceStatsSection'
import InkStatsSection from './components/InkStatsSection'
import SubscriptionStatsSection from './components/SubscriptionStatsSection'

/** العدد مع المعدود بصيغته العربية الصحيحة: صنف واحد، صنفان، 3 أصناف، 11 صنفًا. */
const countItems = (n: number) =>
  n === 1 ? 'صنف واحد' : n === 2 ? 'صنفان' : n <= 10 ? `${n} أصناف` : `${n} صنفًا`

const countDevices = (n: number) =>
  n === 1 ? 'جهاز واحد' : n === 2 ? 'جهازان' : n <= 10 ? `${n} أجهزة` : `${n} جهازًا`

const isIncompleteDevice = (d: Device) =>
  !d.serialNumber?.trim() || !d.location || !d.floor?.trim() || !d.officeNumber?.trim()

export default function Dashboard() {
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

  const inkVouchers = useInkVouchers()
  const inkDispenses = useInkDispenses()

  const deviceStats = useMemo(() => {
    const personal = devices.filter((d) => d.classification === 'personal').length
    const incomplete = devices.filter(isIncompleteDevice).length
    return {
      personal,
      shared: devices.length - personal,
      town: devices.filter((d) => (d.location ?? 'town') === 'town').length,
      field: devices.filter((d) => d.location === 'field').length,
      incomplete,
    }
  }, [devices])

  const inkStats = useMemo(() => {
    const monthKey = new Date().toISOString().slice(0, 7)
    return {
      total: inks.reduce((s, i) => s + i.quantity, 0),
      low: inks.filter(isLowStock).length,
      pending: inkVouchers.filter((v) => v.status === 'pending').length,
      dispensedThisMonth: inkDispenses
        .filter((d) => d.date?.slice(0, 7) === monthKey)
        .reduce((s, d) => s + d.quantity, 0),
    }
  }, [inks, inkVouchers, inkDispenses])

  const subStats = useMemo(() => {
    const counts = { active: 0, expiring: 0, expired: 0, cancelled: 0 }
    for (const s of subscriptions) counts[getSubscriptionStatus(s)] += 1
    return counts
  }, [subscriptions])

  const deviceTone: HeroTone = deviceStats.incomplete > 0 ? 'amber' : 'green'
  const inkTone: HeroTone =
    inks.length > 0 && inkStats.total === 0 ? 'red' : inkStats.low > 0 ? 'amber' : 'green'
  const subTone: HeroTone = subStats.expired > 0 ? 'red' : subStats.expiring > 0 ? 'amber' : 'green'

  if (heroCount === 0) {
    return (
      <div className="mx-auto my-12 max-w-md surface-card p-8 text-center shadow-xs">
        <div className="mb-3 flex justify-center text-slate-400">
          <ShieldAlert className="size-9" strokeWidth={1.75} />
        </div>
        <h1 className="text-lg font-bold text-slate-900">لوحة التحكم</h1>
        <p className="mt-2 text-sm text-slate-500">
          لا توجد أقسام إحصائية مفعّلة لحسابك في لوحة التحكم. يمكنك التنقل عبر القائمة الجانبية إلى الصفحات المصرح لك بها.
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-10">
      <h1 className="sr-only">لوحة التحكم</h1>
      <section
        aria-label="الملخص"
        className={cx(
          'grid gap-4',
          heroCount === 1 ? 'lg:grid-cols-1' : heroCount === 2 ? 'lg:grid-cols-2' : 'lg:grid-cols-3',
        )}
      >
        {canDashboardDevices && (
          <StatusHeroCard
            to={canViewDevices ? '/devices' : undefined}
            svg={Illustrations.devicesHero}
            svgLabel="رسمة مكتب عليه شاشة وكيس وهاتف مكتبي"
            value={devices.length}
            loading={dataLoading && devices.length === 0}
            label="جهاز مسجل"
            metrics={[
              { label: 'شخصي', value: deviceStats.personal, icon: User },
              { label: 'جماعي', value: deviceStats.shared, icon: Users },
              { label: 'داخل المدينة', value: deviceStats.town, icon: Building2 },
              { label: 'في الحقل', value: deviceStats.field, icon: Mountain },
            ]}
            tone={deviceTone}
            status={
              deviceStats.incomplete > 0
                ? `${countDevices(deviceStats.incomplete)} ببيانات ناقصة`
                : 'بيانات الأجهزة مكتملة'
            }
          />
        )}
        {canDashboardInks && (
          <StatusHeroCard
            to="/inks/printers"
            svg={Illustrations.inkHero()}
            svgLabel="رسمة خرطوشة حبر بالألوان الأربعة"
            value={inkStats.total}
            loading={dataLoading && inks.length === 0}
            label="خرطوشة حبر في المخزون"
            metrics={[
              { label: 'تحت حد الطلب', value: inkStats.low, icon: PackageMinus },
              { label: 'أذونات قيد الانتظار', value: inkStats.pending, icon: ClockAlert },
              { label: 'صُرف هذا الشهر', value: inkStats.dispensedThisMonth, icon: ClipboardCheck },
              { label: 'طابعات مسجلة', value: printerTypes.length, icon: Printer },
            ]}
            tone={inkTone}
            status={
              inkTone === 'red'
                ? 'المخزون نافد'
                : inkStats.low > 0
                  ? `${countItems(inkStats.low)} تحت حد الطلب`
                  : 'المخزون سليم'
            }
          />
        )}
        {canDashboardSubs && (
          <StatusHeroCard
            to="/subscriptions/summary"
            svg={Illustrations.subscriptionsHero}
            svgLabel="رسمة الاشتراكات والتراخيص"
            value={subscriptions.length}
            loading={dataLoading && subscriptions.length === 0}
            label="اشتراك وترخيص"
            metrics={[
              { label: 'سارية', value: subStats.active, icon: ShieldCheck },
              { label: 'تنتهي قريبًا', value: subStats.expiring, icon: CalendarClock },
              { label: 'منتهية', value: subStats.expired, icon: CalendarX },
              { label: 'ملغاة', value: subStats.cancelled, icon: ShieldAlert },
            ]}
            tone={subTone}
            status={
              subStats.expired > 0
                ? `${subStats.expired} منتهية وبحاجة للتجديد`
                : subStats.expiring > 0
                  ? `${subStats.expiring} تنتهي قريبًا`
                  : 'جميع الاشتراكات سارية'
            }
          />
        )}
      </section>

      {canDashboardDevices && <DeviceStatsSection />}
      {canDashboardInks && <InkStatsSection />}
      {canDashboardSubs && <SubscriptionStatsSection />}

      {/* {canDashboardDevices && (
        <section aria-labelledby="devices-by-kind">
          <h2 id="devices-by-kind" className="mb-4 text-lg font-bold">
            الأجهزة حسب النوع
          </h2>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {deviceTypes
              .filter((t) => kindCounts[t.id])
              .map((t) => (
                <SmallCard
                  key={t.id}
                  to={canViewDevices ? `/devices?kind=${t.id}` : undefined}
                  svg={Illustrations.device(t.icon)}
                  svgLabel={`رسمة ${t.label}`}
                  value={kindCounts[t.id] ?? 0}
                  label={t.label}
                  artClass="h-24"
                />
              ))}
          </div>
        </section>
      )} */}
    </div>
  )
}
