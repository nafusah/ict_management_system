import type { ComponentType } from 'react'
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { PageLoader } from './PageLoader'
import {
  AuditNavIcon,
  CategoriesNavIcon,
  DashboardNavIcon,
  DevicesNavIcon,
  DictionaryNavIcon,
  EmployeesNavIcon,
  InksNavIcon,
  PrintersNavIcon,
  ProjectsNavIcon,
  ReportsNavIcon,
  SettingsNavIcon,
  StrategyNavIcon,
  SubscriptionsNavIcon,
  UsersNavIcon,
  VouchersNavIcon,
  type NavIconProps,
} from '../shared/components/NavIcons'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { DICTIONARY_TABS } from '../features/dictionary/dictionaryTabs'
import {
  Bell,
  CaretDown,
  CheckCircle,
  ClipboardText,
  Drop,
  Key,
  List,
  DownloadSimple,
  LockSimple,
  SignOut,
  Trash,
  Warning,
  X,
} from '@phosphor-icons/react'
import { useAuthStore } from '../features/auth/authStore'
import { isInstallPromptSnoozed, snoozeInstallPrompt, useInstallApp } from '../shared/pwa'
import { logout, useAuth, useCurrentPermissions, usePermission } from '../shared/data/auth'
import { useInkColors, useInkVouchers, useInks, useSubscriptions } from '../shared/data/store'
import { daysUntilExpiry, getSubscriptionStatus, isLowStock } from '../shared/data/types'
import type { Permission } from '../shared/data/types'
import { Button, Field, Modal, Pill, TextInput, Toast } from '../shared/components/ui'
import { useFocusTrap } from '../shared/hooks/useFocusTrap'
import { cx } from '../shared/lib/cx'

type NavItem = {
  to: string
  label: string
  icon: ComponentType<NavIconProps>
  indent?: boolean
  end?: boolean
  matchPrefix?: string
  permissions?: Permission[]
}

type NavSection = {
  id: string
  title?: string
  items: NavItem[]
}

const NAV_SECTIONS: NavSection[] = [
  {
    id: 'overview',
    items: [
      {
        to: '/',
        label: 'لوحة التحكم',
        icon: DashboardNavIcon,
        permissions: ['dashboard.devices', 'dashboard.inks', 'dashboard.subscriptions'],
      },
      { to: '/reports', label: 'التقارير', icon: ReportsNavIcon, end: true, permissions: ['reports.devices', 'reports.inks', 'reports.subscriptions', 'reports.governance'] },
    ],
  },
  {
    id: 'devices',
    title: 'الأجهزة',
    items: [
      { to: '/devices', label: 'الأجهزة', icon: DevicesNavIcon, permissions: ['devices.view', 'devices.manage'] },
    ],
  },
  {
    id: 'inks',
    title: 'الأحبار',
    items: [
      { to: '/inks', label: 'مخزون الأحبار', icon: InksNavIcon, end: true, permissions: ['inks.view', 'inks.manage'] },
      {
        to: '/inks/printers',
        label: 'الطابعات والأحبار',
        icon: PrintersNavIcon,
        end: true,
        permissions: ['dashboard.inks', 'inks.view', 'inks.manage'],
      },
      {
        to: '/inks/vouchers',
        label: 'أذونات صرف الأحبار',
        icon: VouchersNavIcon,
        end: true,
        permissions: ['inks.vouchers.view', 'inks.vouchers.create', 'inks.vouchers.approve'],
      },
    ],
  },
  {
    id: 'subscriptions',
    title: 'الاشتراكات',
    items: [
      {
        to: '/subscriptions',
        label: 'الاشتراكات والتراخيص',
        icon: SubscriptionsNavIcon,
        end: true,
        permissions: ['subscriptions.view', 'subscriptions.manage'],
      },
      {
        to: '/subscriptions/summary',
        label: 'تصنيفات الاشتراكات',
        icon: CategoriesNavIcon,
        end: true,
        permissions: ['dashboard.subscriptions', 'subscriptions.view', 'subscriptions.manage'],
      },
    ],
  },
  {
    id: 'governance',
    title: 'التخطيط والحوكمة التقنية',
    items: [
      {
        to: '/governance/strategy',
        label: 'الاستراتيجية التقنية',
        icon: StrategyNavIcon,
        end: true,
        permissions: ['strategy.view', 'strategy.manage'],
      },
      {
        to: '/governance/projects',
        label: 'إدارة المشاريع',
        icon: ProjectsNavIcon,
        end: true,
        permissions: ['projects.view', 'projects.manage'],
      },
    ],
  },
]

const NAV: NavItem[] = NAV_SECTIONS.flatMap((s) => s.items)

const BOTTOM_NAV: NavItem[] = [
  { to: '/settings', label: 'الإعدادات', icon: SettingsNavIcon, end: true, permissions: ['settings.manage'] },
  { to: '/settings/users', label: 'المستخدمين', icon: UsersNavIcon, indent: true, permissions: ['settings.manage'] },
  {
    to: '/settings/employees',
    label: 'الموظفين',
    icon: EmployeesNavIcon,
    indent: true,
    permissions: ['employees.manage', 'settings.manage'],
  },
  {
    to: '/settings/audit-logs',
    label: 'سجل التدقيق',
    icon: AuditNavIcon,
    indent: true,
    permissions: ['settings.manage'],
  },
  {
    to: '/dictionary/device-types',
    label: 'القاموس',
    icon: DictionaryNavIcon,
    indent: true,
    matchPrefix: '/dictionary',
    permissions: ['dictionary.deviceTypes', 'dictionary.printerTypes', 'dictionary.inkColors', 'dictionary.brands', 'dictionary.services'],
  },
]

function SidebarLink({
  item,
  pathname,
  onNavigate,
}: {
  item: NavItem
  pathname: string
  onNavigate?: () => void
}) {
  const { to, label, icon: Icon, indent, end, matchPrefix } = item
  return (
    <li>
      <NavLink
        to={to}
        end={end ?? to === '/'}
        onClick={onNavigate}
        data-sidebar-active={matchPrefix && pathname.startsWith(matchPrefix) ? 'true' : undefined}
        className={({ isActive }) => {
          const active = matchPrefix ? pathname.startsWith(matchPrefix) : isActive
          return cx(
            'relative z-10 flex items-center gap-3 rounded-lg text-sm transition-colors duration-300',
            indent ? 'h-9 ps-9 pe-4 text-[13px]' : 'h-10 px-4',
            'focus-visible:outline-2 focus-visible:outline-signal',
            active
              ? 'font-semibold text-white'
              : 'hover:bg-white/[0.04] hover:text-slate-200',
          )
        }}
      >
        {({ isActive }) => {
          const active = matchPrefix ? pathname.startsWith(matchPrefix) : isActive
          return (
            <>
              <span data-active-marker={active ? 'true' : undefined} className="hidden" />
              <Icon
                active={active}
                className={cx(
                  'relative z-10 shrink-0 transition-all duration-300',
                  indent ? 'size-6' : 'size-7',
                  !active && 'opacity-80',
                )}
              />
              <span className="relative z-10">{label}</span>
            </>
          )
        }}
      </NavLink>
    </li>
  )
}

function Sidebar({ onNavigate, onLogout }: { onNavigate?: () => void; onLogout: () => void }) {
  const userPerms = useCurrentPermissions()
  const { pathname } = useLocation()
  const navRef = useRef<HTMLElement>(null)
  const prevTopRef = useRef<number | null>(null)
  const [spot, setSpot] = useState<{ top: number; height: number; visible: boolean }>({
    top: 0,
    height: 44,
    visible: false,
  })
  const [swing, setSwing] = useState<'up' | 'down' | null>(null)

  const canSee = (item: NavItem) =>
    !item.permissions || item.permissions.some((p) => userPerms.includes(p))

  const visibleSections = NAV_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter(canSee),
  })).filter((section) => section.items.length > 0)
  const firstDictRoute =
    DICTIONARY_TABS.find((t) => t.permissions.some((p) => userPerms.includes(p)))?.to ?? '/dictionary/device-types'
  const visibleBottom = BOTTOM_NAV.filter(canSee).map((item) =>
    item.matchPrefix === '/dictionary' ? { ...item, to: firstDictRoute } : item,
  )
  const visibleItemCount = visibleSections.reduce((sum, sec) => sum + sec.items.length, 0)

  useLayoutEffect(() => {
    const nav = navRef.current
    if (!nav) return

    const updateSpot = () => {
      const marker = nav.querySelector<HTMLElement>('[data-active-marker="true"]')
      const link = marker?.closest('a')
      if (!link) {
        setSpot((s) => (s.visible ? { ...s, visible: false } : s))
        return
      }
      const navRect = nav.getBoundingClientRect()
      const linkRect = link.getBoundingClientRect()
      const nextTop = linkRect.top - navRect.top + nav.scrollTop
      const nextHeight = linkRect.height

      if (prevTopRef.current !== null && Math.abs(prevTopRef.current - nextTop) > 2) {
        setSwing(nextTop > prevTopRef.current ? 'down' : 'up')
      }
      prevTopRef.current = nextTop
      setSpot({ top: nextTop, height: nextHeight, visible: true })
    }

    updateSpot()
    window.addEventListener('resize', updateSpot)
    return () => window.removeEventListener('resize', updateSpot)
  }, [pathname, visibleItemCount, visibleBottom.length])

  useEffect(() => {
    if (!swing) return
    const timer = window.setTimeout(() => setSwing(null), 430)
    return () => window.clearTimeout(timer)
  }, [swing])

  return (
    <nav ref={navRef} aria-label="القائمة الرئيسية" className="relative flex h-full flex-col overflow-x-hidden overflow-y-auto bg-slate-900 text-slate-400 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div
        aria-hidden="true"
        className={cx(
          'sidebar-spotlight',
          swing === 'down' && 'sidebar-spotlight-swing-down',
          swing === 'up' && 'sidebar-spotlight-swing-up',
          spot.visible ? 'opacity-100' : 'opacity-0',
        )}
        style={{
          transform: `translateY(${spot.top}px)`,
          height: `${spot.height}px`,
        }}
      >
        <div className="sidebar-spotlight-beam" />
        <div className="sidebar-spotlight-lamp" />
      </div>

      <div className="relative z-10 flex h-[4.5rem] shrink-0 items-center gap-3 px-6">
        <img src="/images/ims_logo_dark_theme.svg" alt="" className="size-10 object-contain" />
        <div className="min-w-0 leading-tight">
          <p className="text-sm font-bold text-white">ICT System</p>
          <p className="truncate text-[11px] text-slate-400">نظام إدارة تقنية المعلومات</p>
        </div>
      </div>
      <div className="relative z-10 flex flex-1 flex-col gap-3 px-2 pt-1 pb-3">
        {visibleSections.map((section) => (
          <div key={section.id}>
            {section.title && <div className="px-4 pb-1.5 text-[11px] font-bold tracking-wide text-slate-500">{section.title}</div>}
            <ul className="flex flex-col gap-0.5">
              {section.items.map((item) => (
                <SidebarLink key={`${item.label}-${item.to}`} item={item} pathname={pathname} onNavigate={onNavigate} />
              ))}
            </ul>
          </div>
        ))}
        {visibleBottom.length > 0 && (
          <div>
            <div className="px-4 pb-1.5 text-[11px] font-bold tracking-wide text-slate-500">النظام والإدارة</div>
            <ul className="flex flex-col gap-0.5">
              {visibleBottom.map((item) => (
                <SidebarLink key={item.to} item={item} pathname={pathname} onNavigate={onNavigate} />
              ))}
            </ul>
          </div>
        )}
      </div>
      <div className="sticky bottom-0 z-10 shrink-0 bg-slate-900 px-6 pt-2 pb-6 shadow-[0_-18px_18px_-4px_var(--color-slate-900)]">
        <button
          type="button"
          onClick={onLogout}
          className="flex h-10 w-full items-center justify-center gap-2 rounded-full bg-white text-sm font-bold text-slate-900 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white pointer-coarse:h-11"
        >
          <SignOut className="size-4" />
          تسجيل الخروج
        </button>
      </div>
    </nav>
  )
}

export default function Layout() {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const { canInstall, install } = useInstallApp()
  const [pwdOpen, setPwdOpen] = useState(false)
  const [pwdToast, setPwdToast] = useState<string | null>(null)
  const [syncError, setSyncError] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuTriggerRef = useRef<HTMLButtonElement>(null)
  const drawerRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)
  useFocusTrap(drawerOpen, drawerRef, () => setDrawerOpen(false))
  useFocusTrap(notifOpen, notifRef, () => setNotifOpen(false))

  useEffect(() => {
    const onSyncError = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail
      setSyncError(detail || 'تعذر حفظ التغييرات على الخادم.')
    }
    window.addEventListener('app:sync-error', onSyncError)
    return () => window.removeEventListener('app:sync-error', onSyncError)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false)
      }
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false)
        menuTriggerRef.current?.focus()
      }
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleKey)
    }
  }, [menuOpen])
  const [lowStockAlertOpen, setLowStockAlertOpen] = useState(() => {
    if (typeof window === 'undefined') return false
    return sessionStorage.getItem('it-low-stock-alert-seen') !== '1'
  })
  const location = useLocation()
  const navigate = useNavigate()
  const handleLogout = () => {
    setDrawerOpen(false)
    logout()
    navigate('/login', { replace: true })
  }
  const session = useAuth()
  const hydrating = useAuthStore((s) => s.hydrating)
  const justLoggedIn = useAuthStore((s) => s.justLoggedIn)
  const clearJustLoggedIn = useAuthStore((s) => s.clearJustLoggedIn)
  const [showLoginLoader, setShowLoginLoader] = useState(() => justLoggedIn || hydrating)
  const [minTimePassed, setMinTimePassed] = useState(false)
  const [loaderFading, setLoaderFading] = useState(false)

  useEffect(() => {
    if (!showLoginLoader) return
    const timer = window.setTimeout(() => setMinTimePassed(true), 750)
    return () => window.clearTimeout(timer)
  }, [showLoginLoader])

  useEffect(() => {
    if (!showLoginLoader || !minTimePassed || hydrating) return
    setLoaderFading(true)
    const hideTimer = window.setTimeout(() => {
      setShowLoginLoader(false)
      clearJustLoggedIn()
    }, 280)
    return () => window.clearTimeout(hideTimer)
  }, [showLoginLoader, minTimePassed, hydrating, clearJustLoggedIn])

  const inks = useInks()
  const inkVouchers = useInkVouchers()
  const inkColors = useInkColors()
  const subscriptions = useSubscriptions()
  const canSeeInkAlerts = usePermission(['dashboard.inks', 'inks.view', 'inks.manage'])
  const canSeeSubAlerts = usePermission(['dashboard.subscriptions', 'subscriptions.view', 'subscriptions.manage'])
  const canApproveVouchers = usePermission('inks.vouchers.approve')
  const canOpenInksPage = usePermission(['inks.view', 'inks.manage'])
  const canOpenSubsPage = usePermission(['subscriptions.view', 'subscriptions.manage'])
  const lowStockInks = useMemo(() => inks.filter(isLowStock), [inks])
  const showLowStockAlert = !showLoginLoader && canSeeInkAlerts && lowStockAlertOpen && lowStockInks.length > 0

  // رسالة التثبيت: تظهر عند فتح النظام إذا كان المتصفح يسمح بالتثبيت،
  // بعد شاشة التحميل وتنبيه نقص الأحبار حتى لا تتراكم النوافذ
  const [installSnoozed, setInstallSnoozed] = useState(isInstallPromptSnoozed)
  const showInstallPrompt = canInstall && !installSnoozed && !showLoginLoader && !showLowStockAlert
  const dismissInstallPrompt = () => {
    snoozeInstallPrompt()
    setInstallSnoozed(true)
  }
  const acceptInstallPrompt = async () => {
    const accepted = await install()
    if (!accepted) dismissInstallPrompt()
  }

  const dismissLowStockAlert = () => {
    sessionStorage.setItem('it-low-stock-alert-seen', '1')
    setLowStockAlertOpen(false)
  }

  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('it-management:dismissed-notifs')
      const parsed = raw ? JSON.parse(raw) : []
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
    } catch {
      return []
    }
  })

  const persistDismissed = (next: string[]) => {
    setDismissedIds(next)
    try {
      localStorage.setItem('it-management:dismissed-notifs', JSON.stringify(next))
    } catch {
      // ignore storage errors
    }
  }

  const rawNotifications = useMemo(() => {
    const items: {
      id: string
      title: string
      subtitle: string
      badge: string
      tone: 'red' | 'amber'
      to: string
      kind: 'ink' | 'subscription' | 'voucher'
    }[] = []

    if (canApproveVouchers) {
      for (const v of inkVouchers) {
        if (v.status === 'pending') {
          const totalUnits = v.items.reduce((sum, it) => sum + it.quantity, 0)
          items.push({
            id: `vch-${v.id}`,
            title: `إذن صرف ${v.id} — ${v.department}`,
            subtitle: `بواسطة ${v.requesterName} • ${totalUnits} عبوة`,
            badge: 'قيد الانتظار',
            tone: 'amber',
            to: '/inks/vouchers',
            kind: 'voucher',
          })
        }
      }
    }

    if (canSeeSubAlerts) {
      for (const sub of subscriptions) {
        const st = getSubscriptionStatus(sub)
        if (st === 'expired' || st === 'expiring') {
          const days = daysUntilExpiry(sub.endDate)
          items.push({
            id: `sub-${sub.id}`,
            title: sub.serviceName,
            subtitle:
              days < 0
                ? `${sub.provider} • منتهي منذ ${Math.abs(days)} يوم`
                : days === 0
                  ? `${sub.provider} • ينتهي اليوم`
                  : `${sub.provider} • متبقي ${days} يوم`,
            badge: st === 'expired' ? 'منتهي' : 'قارب الانتهاء',
            tone: st === 'expired' ? 'red' : 'amber',
            to: canOpenSubsPage ? `/subscriptions?status=${st}` : '/',
            kind: 'subscription',
          })
        }
      }
    }

    if (canSeeInkAlerts) {
      for (const ink of inks) {
        if (isLowStock(ink)) {
          const colorName = inkColors.find((c) => c.id === ink.color)?.name ?? ink.color
          items.push({
            id: `ink-${ink.id}`,
            title: ink.model,
            subtitle: `${ink.brand} (${colorName}) • المتوفر ${ink.quantity} من حد ${ink.alertThreshold}`,
            badge: 'تحت حد الطلب',
            tone: 'amber',
            to: canOpenInksPage ? '/inks?low=1' : '/',
            kind: 'ink',
          })
        }
      }
    }

    return items
  }, [inks, inkVouchers, inkColors, subscriptions, canSeeInkAlerts, canSeeSubAlerts, canApproveVouchers, canOpenInksPage, canOpenSubsPage])

  const notifications = useMemo(
    () => rawNotifications.filter((n) => !dismissedIds.includes(n.id)),
    [rawNotifications, dismissedIds],
  )

  const dismissNotification = (id: string) => {
    if (dismissedIds.includes(id)) return
    persistDismissed([...dismissedIds, id])
  }

  const clearAllNotifications = () => {
    const merged = Array.from(new Set([...dismissedIds, ...notifications.map((n) => n.id)]))
    persistDismissed(merged)
  }

  const allNav = [...NAV, ...BOTTOM_NAV]
  const current = allNav.find((n) =>
    n.matchPrefix
      ? location.pathname.startsWith(n.matchPrefix)
      : n.to === '/' || ('end' in n && n.end)
        ? location.pathname === n.to
        : location.pathname.startsWith(n.to),
  )

  useEffect(() => {
    document.title = current?.label ? `${current.label} | ICT Management System` : 'ICT Management System'
  }, [current])

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.pathname])

  return (
    <div className="relative min-h-screen lg:bg-slate-900">
      {showLoginLoader ? (
        <div
          role="status"
          aria-live="polite"
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-white transition-opacity duration-300 ${
            loaderFading ? 'pointer-events-none opacity-0' : 'opacity-100'
          }`}
        >
          <div className="relative flex size-24 items-center justify-center">
            <div className="absolute inset-0 animate-spin rounded-full border-[3px] border-slate-100 border-t-signal" />
            <img
              src="/images/ims_logo.svg"
              alt="شعار النظام"
              className="size-12 object-contain"
            />
          </div>
          <p className="mt-4 text-sm font-bold text-slate-900">جاري تجهيز لوحة التحكم...</p>
          <div className="mt-3 h-1 w-40 overflow-hidden rounded-full bg-slate-100">
            <div className="loading-bar-anim h-full w-1/2 rounded-full bg-signal" />
          </div>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="auth-veil-enter pointer-events-none fixed inset-0 z-40 bg-white"
        />
      )}
      {/* ملء الشاشة: قائمة جانبية ثابتة، ولوح المحتوى بزوايا دائرية بجانبها */}
      <div className="flex min-h-screen">
      <aside
        className={cx(
          'fixed inset-y-0 start-0 z-20 hidden w-64 lg:block',
          showLoginLoader ? 'opacity-0' : 'auth-sidebar-enter',
        )}
      >
        <Sidebar onLogout={handleLogout} />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            aria-label="إغلاق القائمة"
            className="absolute inset-0 bg-slate-900/50"
            onClick={() => setDrawerOpen(false)}
          />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="قائمة التنقل"
            className="absolute inset-y-0 right-0 w-72 max-w-[85%]"
          >
            <button
              data-autofocus
              aria-label="إغلاق القائمة"
              onClick={() => setDrawerOpen(false)}
              className="absolute top-4 left-3 z-20 rounded p-1 text-slate-400 hover:text-white focus-visible:outline-2 focus-visible:outline-signal pointer-coarse:p-2.5"
            >
              <X className="size-5" />
            </button>
            <Sidebar onNavigate={() => setDrawerOpen(false)} onLogout={handleLogout} />
          </div>
        </div>
      )}

      <div className="flex min-h-screen min-w-0 flex-1 flex-col bg-panel lg:ms-64 lg:rounded-s-[1.75rem]">
        <header
          className={cx(
            'sticky top-0 z-30 flex h-16 items-center gap-3 bg-panel/90 px-4 backdrop-blur-md sm:px-6 lg:h-20 lg:rounded-ss-[1.75rem] lg:px-8',
            showLoginLoader ? 'opacity-0' : 'auth-header-enter',
          )}
        >
          <button
            aria-label="فتح القائمة"
            onClick={() => setDrawerOpen(true)}
            className="rounded-md p-2 text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-slate-900 pointer-coarse:p-3 lg:hidden"
          >
            <List className="size-5" />
          </button>
          <div className="ms-auto flex items-center gap-1 rounded-full bg-slate-900 p-1 shadow-sm">
            <button
              type="button"
              aria-label={
                notifications.length > 0 ? `الإشعارات (${notifications.length} تنبيه)` : 'الإشعارات'
              }
              aria-haspopup="dialog"
              onClick={() => setNotifOpen(true)}
              className="relative inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-slate-200 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 pointer-coarse:size-11"
            >
              <Bell className="size-5" />
              {notifications.length > 0 && (
                <span aria-hidden="true" className="absolute top-0.5 left-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white ring-2 ring-slate-900">
                  {notifications.length}
                </span>
              )}
            </button>
            <div ref={menuRef} className="relative">
              <button
                ref={menuTriggerRef}
                type="button"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex cursor-pointer items-center gap-2 rounded-full py-0.5 ps-3 pe-0.5 text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
              >
                <span className="hidden max-w-40 truncate text-xs font-bold sm:inline">{session?.name ?? 'مدير النظام'}</span>
                <CaretDown className={cx('size-3.5 text-slate-300 transition-transform', menuOpen && 'rotate-180')} />
                <span className="flex size-8 items-center justify-center rounded-full bg-white text-xs font-bold text-slate-900 pointer-coarse:size-10">
                  {(session?.name ?? 'IT').trim().charAt(0)}
                </span>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute top-full left-0 z-40 mt-3 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg"
                >
                  <div className="border-b border-slate-100 px-3.5 py-2.5">
                    <p className="truncate text-xs font-bold text-slate-900">{session?.name ?? 'مدير النظام'}</p>
                    {session?.email && (
                      <p className="mt-0.5 truncate text-[11px] text-slate-500" dir="ltr">
                        {session.email}
                      </p>
                    )}
                  </div>
                  <div className="p-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false)
                        setPwdOpen(true)
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-right text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    >
                      <LockSimple className="size-4 text-slate-500" />
                      تغيير كلمة المرور
                    </button>
                    {canInstall && (
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMenuOpen(false)
                          void install()
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-right text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
                      >
                        <DownloadSimple className="size-4 text-slate-500" />
                        تثبيت كتطبيق سطح مكتب
                      </button>
                    )}
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setMenuOpen(false)
                        handleLogout()
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-right text-xs font-medium text-red-700 transition-colors hover:bg-red-50"
                    >
                      <SignOut className="size-4" />
                      تسجيل الخروج
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {notifOpen && (
          <div className="fixed inset-0 z-50">
            <button
              aria-label="إغلاق الإشعارات"
              className="absolute inset-0 bg-slate-900/45"
              onClick={() => setNotifOpen(false)}
            />
            <div
              ref={notifRef}
              role="dialog"
              aria-modal="true"
              aria-label="لوحة الإشعارات"
              className="drawer-left-enter absolute inset-y-0 left-0 flex w-96 max-w-[92vw] flex-col border-r border-slate-200 bg-white shadow-2xl"
            >
              <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
                <div className="flex items-center gap-2.5">
                  <Bell className="size-5 text-slate-800" />
                  <h2 className="text-base font-bold text-slate-900">الإشعارات</h2>
                  {notifications.length > 0 && <Pill tone="red">{notifications.length}</Pill>}
                </div>
                <div className="flex items-center gap-1.5">
                  {notifications.length > 0 && (
                    <button
                      type="button"
                      onClick={clearAllNotifications}
                      className="cursor-pointer rounded-md px-2 py-1 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 hover:text-red-700"
                    >
                      حذف الكل
                    </button>
                  )}
                  <button
                    type="button"
                    data-autofocus
                    aria-label="إغلاق"
                    onClick={() => setNotifOpen(false)}
                    className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-slate-900 pointer-coarse:p-3"
                  >
                    <X className="size-5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3">
                {notifications.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                    <CheckCircle className="size-10 text-emerald-600" weight="duotone" />
                    <p className="mt-3 text-sm font-bold text-slate-900">لا توجد تنبيهات حالياً</p>
                    <p className="mt-1 text-xs text-slate-500">
                      جميع الاشتراكات سارية ومخزون الأحبار فوق حد الطلب.
                    </p>
                  </div>
                ) : (
                  <ul className="space-y-2">
                    {notifications.map((n) => (
                      <li key={n.id} className="group relative rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300 hover:bg-slate-50">
                        <Link
                          to={n.to}
                          onClick={() => setNotifOpen(false)}
                          className="block rounded-xl p-3.5 pe-10 focus-visible:outline-2 focus-visible:outline-slate-900 pointer-coarse:pe-14"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                              {n.kind === 'voucher' ? (
                                <ClipboardText className="size-4 shrink-0 text-amber-600" weight="duotone" />
                              ) : n.kind === 'ink' ? (
                                <Drop className="size-4 shrink-0 text-slate-600" weight="duotone" />
                              ) : (
                                <Key className="size-4 shrink-0 text-slate-600" weight="duotone" />
                              )}
                              <bdi>{n.title}</bdi>
                            </span>
                            <Pill tone={n.tone}>{n.badge}</Pill>
                          </div>
                          <p className="mt-1.5 text-xs text-slate-500">{n.subtitle}</p>
                        </Link>
                        <button
                          type="button"
                          aria-label="حذف الإشعار"
                          title="حذف الإشعار"
                          onClick={() => dismissNotification(n.id)}
                          className="absolute top-3 left-2.5 cursor-pointer rounded-md p-1 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 focus-visible:outline-2 focus-visible:outline-slate-900 pointer-coarse:top-1.5 pointer-coarse:left-1 pointer-coarse:p-3"
                        >
                          <Trash className="size-4" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
        <main
          className={cx(
            'mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:px-8 lg:pt-2 lg:pb-8',
            showLoginLoader ? 'opacity-0' : 'auth-main-enter',
          )}
        >
          {/* Suspense خارج الحاوية: تبقى الصفحة الحالية ظاهرة حتى تجهز التالية بدل وميض شاشة التحميل */}
          <Suspense fallback={<PageLoader />}>
            <div key={location.pathname} className="page-transition">
              <Outlet />
            </div>
          </Suspense>
        </main>
      </div>
      </div>

      <Modal
        open={showLowStockAlert}
        onClose={dismissLowStockAlert}
        size="sm"
        title="تنبيه نقص مخزون الأحبار"
        description={`يوجد ${lowStockInks.length} صنف حبر وصل إلى حد التنبيه أو أقل ويحتاج لإعادة التزويد.`}
        footer={
          <>
            <Button onClick={dismissLowStockAlert}>إغلاق</Button>
            {canOpenInksPage && (
              <Button
                variant="primary"
                onClick={() => {
                  dismissLowStockAlert()
                  navigate('/inks?low=1')
                }}
              >
                عرض المخزون الناقص
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 rounded-lg bg-amber-500 px-3.5 py-2.5 text-sm font-bold text-slate-950">
            <Warning className="size-5 shrink-0" weight="duotone" />
            <span>يرجى مراجعة الأصناف التالية قبل نفادها بالكامل:</span>
          </div>
          <ul className="max-h-60 divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200">
            {lowStockInks.map((ink) => {
              const colorName = inkColors.find((c) => c.id === ink.color)?.name ?? ink.color
              return (
                <li key={ink.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-bold text-slate-900">
                      <bdi>{ink.model}</bdi>
                    </p>
                    <p className="text-xs text-slate-500">
                      {ink.brand} • {colorName}
                    </p>
                  </div>
                  <Pill tone={ink.quantity === 0 ? 'red' : 'amber'}>
                    {ink.quantity === 0 ? 'نفد (0)' : `المتوفر ${ink.quantity} / ${ink.alertThreshold}`}
                  </Pill>
                </li>
              )
            })}
          </ul>
        </div>
      </Modal>

      <Modal
        open={showInstallPrompt}
        onClose={dismissInstallPrompt}
        size="sm"
        title="تثبيت النظام على جهازك"
        footer={
          <>
            <Button onClick={dismissInstallPrompt}>لاحقاً</Button>
            <Button variant="primary" onClick={() => void acceptInstallPrompt()}>
              <DownloadSimple className="size-4" />
              تثبيت التطبيق
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-4">
          <img src="/icons/icon-192.png" alt="" className="size-14 shrink-0 rounded-xl" />
          <p className="text-sm leading-6 text-slate-600">
            افتح النظام من أيقونة على سطح المكتب وشريط المهام، في نافذة مستقلة بدون شريط المتصفح.
          </p>
        </div>
      </Modal>

      <ChangePasswordModal
        open={pwdOpen}
        onClose={() => setPwdOpen(false)}
        onSuccess={() => {
          setPwdOpen(false)
          setPwdToast('تم تغيير كلمة المرور بنجاح')
        }}
      />

      <Toast message={pwdToast} tone="green" onClose={() => setPwdToast(null)} />
      <Toast message={syncError} tone="red" onClose={() => setSyncError(null)} />
    </div>
  )
}

function ChangePasswordModal({
  open,
  onClose,
  onSuccess,
}: {
  open: boolean
  onClose: () => void
  onSuccess: () => void
}) {
  const changePassword = useAuthStore((s) => s.changePassword)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setError('')
    setSaving(false)
  }, [open])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    if (newPassword.length < 8) {
      setError('كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.')
      return
    }
    setSaving(true)
    const res = await changePassword(currentPassword, newPassword)
    setSaving(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    onSuccess()
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title="تغيير كلمة المرور"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            إلغاء
          </Button>
          <Button variant="primary" type="submit" form="change-pwd-form" disabled={saving}>
            {saving ? 'جارٍ الحفظ...' : 'حفظ كلمة المرور'}
          </Button>
        </>
      }
    >
      <form id="change-pwd-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
        {error && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
            {error}
          </p>
        )}
        <Field label="كلمة المرور الحالية">
          {(id) => (
            <TextInput
              id={id}
              type="password"
              dir="ltr"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoFocus
            />
          )}
        </Field>
        <Field label="كلمة المرور الجديدة">
          {(id) => (
            <TextInput
              id={id}
              type="password"
              dir="ltr"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          )}
        </Field>
        <Field label="تأكيد كلمة المرور الجديدة">
          {(id) => (
            <TextInput
              id={id}
              type="password"
              dir="ltr"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          )}
        </Field>
      </form>
    </Modal>
  )
}
