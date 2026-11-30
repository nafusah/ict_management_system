/**
 * تاريخ YYYY-MM-DD بالتوقيت المحلي للجهاز.
 * لا تستخدم toISOString().slice(0, 10): تعطي تاريخ UTC، أي تاريخ الأمس في ليبيا بين 00:00 و02:00.
 */
export function localDateIso(d: Date = new Date()): string {
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}
