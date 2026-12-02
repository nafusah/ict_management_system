import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { Clock, Droplets, Info, KeyRound, MonitorSmartphone, Plus, Send, Target, X } from 'lucide-react'
import { SettingsTabs } from './components/SettingsTabs'
import { Button, Field, PageHeader, TextInput, Toast } from '../../shared/components/ui'
import { cx } from '../../shared/lib/cx'
import {
  fetchSettingsFromApi,
  saveSettingsToApi,
  sendTestNotificationEmail,
  type GeneralSettingsData,
  type NotificationChannel,
  type NotificationEvent,
} from './settingsStore'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const WEEKDAYS = [
  { id: 'sun', label: 'الأحد' },
  { id: 'mon', label: 'الإثنين' },
  { id: 'tue', label: 'الثلاثاء' },
  { id: 'wed', label: 'الأربعاء' },
  { id: 'thu', label: 'الخميس' },
  { id: 'fri', label: 'الجمعة' },
  { id: 'sat', label: 'السبت' },
] as const

const CHANNELS: {
  id: NotificationChannel
  title: string
  subtitle: string
  icon: ReactNode
  accent: string
  events: { id: NotificationEvent; label: string; hint: string }[]
}[] = [
  {
    id: 'devices',
    title: 'إشعارات الأجهزة',
    subtitle: 'حركات عهدة الأجهزة: التسليم والنقل بين الموظفين والإرجاع للمخزن',
    icon: <MonitorSmartphone className="size-5" />,
    accent: 'bg-slate-100 text-slate-600',
    events: [
      { id: 'device_assigned', label: 'تسليم جهاز', hint: 'عند تسجيل جهاز جديد وتسليمه لموظف' },
      { id: 'device_transferred', label: 'نقل عهدة', hint: 'عند نقل جهاز من موظف أو إدارة لأخرى' },
      { id: 'device_returned', label: 'إرجاع للمخزن', hint: 'عند إرجاع جهاز إلى مخزن تقنية المعلومات' },
    ],
  },
  {
    id: 'inks',
    title: 'إشعارات الأحبار',
    subtitle: 'صرف الأحبار وتوريد المخزون والتنبيه عند النقص',
    icon: <Droplets className="size-5" />,
    accent: 'bg-slate-100 text-slate-600',
    events: [
      { id: 'ink_dispensed', label: 'صرف حبر', hint: 'عند كل عملية صرف (نسخة الموظف المستلم تُرسل دائماً)' },
      { id: 'ink_restocked', label: 'توريد مخزون', hint: 'عند إضافة كمية جديدة للمخزون' },
      { id: 'ink_low_stock', label: 'نقص المخزون', hint: 'عند وصول صنف إلى حد التنبيه أو أقل' },
    ],
  },
  {
    id: 'subscriptions',
    title: 'إشعارات الاشتراكات والتراخيص',
    subtitle: 'الاشتراكات الجديدة والتجديدات والتنبيه بقرب الانتهاء أو الانتهاء',
    icon: <KeyRound className="size-5" />,
    accent: 'bg-slate-100 text-slate-600',
    events: [
      { id: 'subscription_changed', label: 'إضافة / تجديد', hint: 'عند إضافة اشتراك جديد أو تجديده' },
      { id: 'subscription_expiring', label: 'قرب الانتهاء والانتهاء', hint: 'تنبيهات دورية حسب الجدول أدناه' },
    ],
  },
  {
    id: 'governance',
    title: 'إشعارات التخطيط والحوكمة التقنية',
    subtitle: 'مستلمو إشعارات الأهداف الاستراتيجية والمشاريع التقنية',
    icon: <Target className="size-5" />,
    accent: 'bg-slate-100 text-slate-600',
    events: [],
  },
]

type Recipients = Record<NotificationChannel, { to: string[]; cc: string[] }>

const EMPTY_RECIPIENTS: Recipients = {
  devices: { to: [], cc: [] },
  inks: { to: [], cc: [] },
  subscriptions: { to: [], cc: [] },
  governance: { to: [], cc: [] },
}

function EmailListInput({
  label,
  hint,
  placeholder,
  emails,
  onChange,
}: {
  label: string
  hint: string
  placeholder: string
  emails: string[]
  onChange: (next: string[]) => void
}) {
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)

  const addEmail = () => {
    const normalized = draft.trim().toLowerCase()
    if (!normalized) return
    if (!EMAIL_RE.test(normalized)) {
      setError('يرجى إدخال بريد إلكتروني صحيح.')
      return
    }
    if (!emails.includes(normalized)) {
      onChange([...emails, normalized])
    }
    setDraft('')
    setError(null)
  }

  return (
    <Field label={label} hint={hint} error={error ?? undefined}>
      {(id, desc) => (
        <div className="space-y-2">
          <div className="flex gap-2">
            <TextInput
              id={id}
              aria-describedby={desc}
              type="email"
              dir="ltr"
              placeholder={placeholder}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value)
                if (error) setError(null)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addEmail()
                }
              }}
            />
            <Button type="button" variant="secondary" onClick={addEmail}>
              <Plus className="size-4" />
              إضافة
            </Button>
          </div>
          {emails.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {emails.map((email) => (
                <span
                  key={email}
                  dir="ltr"
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                >
                  {email}
                  <button
                    type="button"
                    aria-label={`حذف ${email}`}
                    onClick={() => onChange(emails.filter((item) => item !== email))}
                    className="cursor-pointer rounded-full p-0.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                  >
                    <X className="size-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </Field>
  )
}

function EventToggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint: string
  checked: boolean
  onChange: (next: boolean) => void
}) {
  return (
    <label
      className={cx(
        'flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2.5 transition-colors',
        checked ? 'border-slate-900 bg-white' : 'border-slate-200 bg-slate-50 text-slate-500',
      )}
    >
      <input
        type="checkbox"
        role="switch"
        className="mt-0.5 size-4 shrink-0 accent-slate-900"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span>
        <span className="block text-sm font-semibold text-slate-900">{label}</span>
        <span className="block text-xs text-slate-500">{hint}</span>
      </span>
    </label>
  )
}

export default function NotificationSettingsPage() {
  const [baseSettings, setBaseSettings] = useState<GeneralSettingsData>({
    orgName: 'إدارة الاتصالات وتقنية المعلومات',
    adminName: 'مدير النظام',
    adminEmail: 'it-admin@company.local',
    defaultInkThreshold: 3,
  })
  const [recipients, setRecipients] = useState<Recipients>(EMPTY_RECIPIENTS)
  const [events, setEvents] = useState<Partial<Record<NotificationEvent, boolean>>>({})
  const [subscriptionAlertDays, setSubscriptionAlertDays] = useState<string[]>(['sun', 'mon', 'tue', 'wed', 'thu'])
  const [subscriptionAlertTime, setSubscriptionAlertTime] = useState('09:00')
  const [saving, setSaving] = useState(false)
  const [sendingTestChannel, setSendingTestChannel] = useState<NotificationChannel | null>(null)
  const [toast, setToast] = useState<{ message: string; tone: 'green' | 'red' } | null>(null)

  useEffect(() => {
    void fetchSettingsFromApi().then((remote) => {
      if (!remote) return
      setBaseSettings({
        orgName: remote.orgName,
        adminName: remote.adminName,
        adminEmail: remote.adminEmail,
        defaultInkThreshold: remote.defaultInkThreshold,
      })
      setRecipients({
        devices: { to: remote.deviceToEmails ?? [], cc: remote.deviceCcEmails ?? [] },
        inks: { to: remote.notificationToEmails ?? [], cc: remote.notificationCcEmails ?? [] },
        subscriptions: { to: remote.subscriptionToEmails ?? [], cc: remote.subscriptionCcEmails ?? [] },
        governance: { to: remote.governanceToEmails ?? [], cc: remote.governanceCcEmails ?? [] },
      })
      setEvents(remote.notificationEvents ?? {})
      setSubscriptionAlertDays(remote.subscriptionAlertDays ?? ['sun', 'mon', 'tue', 'wed', 'thu'])
      setSubscriptionAlertTime(remote.subscriptionAlertTime ?? '09:00')
    })
  }, [])

  const setChannel = (channel: NotificationChannel, field: 'to' | 'cc', next: string[]) =>
    setRecipients((prev) => ({ ...prev, [channel]: { ...prev[channel], [field]: next } }))

  const toggleDay = (dayId: string) => {
    setSubscriptionAlertDays((prev) => (prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId]))
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      await saveSettingsToApi({
        ...baseSettings,
        deviceToEmails: recipients.devices.to,
        deviceCcEmails: recipients.devices.cc,
        notificationToEmails: recipients.inks.to,
        notificationCcEmails: recipients.inks.cc,
        subscriptionToEmails: recipients.subscriptions.to,
        subscriptionCcEmails: recipients.subscriptions.cc,
        governanceToEmails: recipients.governance.to,
        governanceCcEmails: recipients.governance.cc,
        notificationEvents: events,
        subscriptionAlertDays,
        subscriptionAlertTime,
      })
      setToast({ message: 'تم حفظ إعدادات الإشعارات بنجاح', tone: 'green' })
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : 'تعذر حفظ إعدادات الإشعارات.',
        tone: 'red',
      })
    } finally {
      setSaving(false)
    }
  }

  const handleSendTestEmail = async (channel: NotificationChannel) => {
    const { to, cc } = recipients[channel]
    if (to.length === 0) {
      setToast({ message: 'يرجى إضافة بريد واحد على الأقل في المستلمين (To) أولاً.', tone: 'red' })
      return
    }
    setSendingTestChannel(channel)
    const res = await sendTestNotificationEmail({ channel, to, cc })
    setSendingTestChannel(null)
    setToast(res.ok ? { message: res.message, tone: 'green' } : { message: res.error, tone: 'red' })
  }

  return (
    <div>
      <PageHeader
        title="إعدادات الإشعارات"
        description="لكل قسم مستلمون خاصون به (To / CC)، ويمكن تشغيل أو إيقاف كل نوع من الإشعارات على حدة."
      />

      <SettingsTabs />

      <nav aria-label="أقسام الإشعارات" className="mb-5 flex max-w-4xl flex-wrap gap-2">
        {CHANNELS.map((c) => (
          <a
            key={c.id}
            href={`#notif-${c.id}`}
            className="inline-flex h-8 items-center gap-2 rounded-full border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 pointer-coarse:h-11"
          >
            <span className={cx('flex size-5 items-center justify-center rounded-full [&_svg]:size-3.5', c.accent)}>{c.icon}</span>
            {c.title.replace('إشعارات ', '')}
            <span className="rounded-full bg-slate-100 px-1.5 tabular-nums text-slate-500">{recipients[c.id].to.length}</span>
          </a>
        ))}
      </nav>

      <form onSubmit={handleSave} className="max-w-4xl space-y-6">
        {CHANNELS.map((channel) => (
          <section
            key={channel.id}
            id={`notif-${channel.id}`}
            className="scroll-mt-24 surface-card p-6"
          >
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <span className={cx('flex size-10 items-center justify-center rounded-md', channel.accent)}>{channel.icon}</span>
                <div>
                  <h2 className="text-base font-bold text-slate-900">{channel.title}</h2>
                  <p className="text-xs text-slate-500">{channel.subtitle}</p>
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                disabled={sendingTestChannel === channel.id}
                onClick={() => void handleSendTestEmail(channel.id)}
              >
                <Send className="size-4" />
                {sendingTestChannel === channel.id ? 'جارٍ الإرسال...' : 'إرسال بريد تجريبي'}
              </Button>
            </div>

            <div className="grid gap-4">
              {channel.events.length > 0 ? (
                <div>
                  <span className="mb-2 block text-sm font-medium text-slate-700">الإشعارات المفعّلة</span>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {channel.events.map((ev) => (
                      <EventToggle
                        key={ev.id}
                        label={ev.label}
                        hint={ev.hint}
                        checked={events[ev.id] ?? true}
                        onChange={(next) => setEvents((prev) => ({ ...prev, [ev.id]: next }))}
                      />
                    ))}
                  </div>
                </div>
              ) : (
                <p className="flex items-start gap-2 rounded-md bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                  <Info className="mt-0.5 size-4 shrink-0 text-slate-400" />
                  لا توجد إشعارات تلقائية لهذا القسم حالياً. احفظ المستلمين الآن ليتم استخدامهم عند تفعيل إشعارات الحوكمة.
                </p>
              )}

              <EmailListInput
                label="المستلمون الأساسيون (To)"
                hint="أضف عناوين البريد الإلكتروني التي تصلها الرسالة مباشرة"
                placeholder="example@nafusah.com"
                emails={recipients[channel.id].to}
                onChange={(next) => setChannel(channel.id, 'to', next)}
              />

              <EmailListInput
                label="نسخة إلى (CC)"
                hint="عناوين البريد الإلكتروني التي تصلها نسخة من الإشعارات"
                placeholder="cc@nafusah.com"
                emails={recipients[channel.id].cc}
                onChange={(next) => setChannel(channel.id, 'cc', next)}
              />

              {channel.id === 'subscriptions' && (
                <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Clock className="size-4 text-slate-600" />
                    جدول إرسال تنبيهات الاشتراكات التلقائية
                  </div>
                  <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
                    <div>
                      <span className="mb-2 block text-xs font-semibold text-slate-700">أيام الإرسال</span>
                      <div className="flex flex-wrap gap-1.5">
                        {WEEKDAYS.map((day) => {
                          const active = subscriptionAlertDays.includes(day.id)
                          return (
                            <button
                              key={day.id}
                              type="button"
                              onClick={() => toggleDay(day.id)}
                              className={cx(
                                'cursor-pointer rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors pointer-coarse:min-h-11',
                                active
                                  ? 'border-slate-900 bg-slate-900 text-white'
                                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100',
                              )}
                            >
                              {day.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <Field label="ساعة الإرسال" hint="بتوقيت الخادم">
                      {(id, desc) => (
                        <TextInput
                          id={id}
                          aria-describedby={desc}
                          type="time"
                          dir="ltr"
                          value={subscriptionAlertTime}
                          onChange={(e) => setSubscriptionAlertTime(e.target.value)}
                        />
                      )}
                    </Field>
                  </div>
                </div>
              )}
            </div>
          </section>
        ))}

        <div className="sticky bottom-4 flex items-center justify-end gap-3">
          <Button type="submit" variant="primary" disabled={saving} className="shadow-lg">
            {saving ? 'جارٍ الحفظ...' : 'حفظ إعدادات الإشعارات'}
          </Button>
        </div>

        <Toast message={toast?.message ?? null} tone={toast?.tone ?? 'green'} onClose={() => setToast(null)} />
      </form>
    </div>
  )
}
