import { create } from 'zustand'

/** حدث المتصفح الذي يسمح بعرض نافذة "تثبيت التطبيق" (Chrome / Edge). */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const isStandalone = () =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

const usePwaStore = create<{ prompt: BeforeInstallPromptEvent | null; installed: boolean }>(() => ({
  prompt: null,
  installed: typeof window !== 'undefined' && isStandalone(),
}))

/** تسجيل Service Worker والتقاط إمكانية التثبيت. يُستدعى مرة واحدة عند بدء التطبيق. */
export function setupPwa() {
  if (typeof window === 'undefined') return

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    usePwaStore.setState({ prompt: e as BeforeInstallPromptEvent })
  })
  window.addEventListener('appinstalled', () => {
    usePwaStore.setState({ prompt: null, installed: true })
  })

  // في وضع التطوير لا نسجل الـ SW حتى لا يتعارض مع التحديث الفوري (HMR)
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => undefined)
    })
  }
}

const SNOOZE_KEY = 'it-management:install-prompt-snooze-until'
const SNOOZE_DAYS = 7

/** هل أجّل المستخدم رسالة التثبيت مؤخراً؟ */
export function isInstallPromptSnoozed() {
  try {
    return Date.now() < Number(localStorage.getItem(SNOOZE_KEY) ?? 0)
  } catch {
    return false
  }
}

/** تأجيل رسالة التثبيت أسبوعاً. */
export function snoozeInstallPrompt() {
  try {
    localStorage.setItem(SNOOZE_KEY, String(Date.now() + SNOOZE_DAYS * 24 * 60 * 60 * 1000))
  } catch {
    // تجاهل أخطاء التخزين
  }
}

/** هل يمكن عرض زر "تثبيت التطبيق"؟ ودالة لتنفيذ التثبيت. */
export function useInstallApp() {
  const prompt = usePwaStore((s) => s.prompt)
  const installed = usePwaStore((s) => s.installed)

  const install = async () => {
    if (!prompt) return false
    await prompt.prompt()
    const { outcome } = await prompt.userChoice
    usePwaStore.setState({ prompt: null })
    return outcome === 'accepted'
  }

  return { canInstall: !!prompt && !installed, installed, install }
}
