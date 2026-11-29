/* دوال مشتركة لحساب إحصائيات لوحة التحكم. */

export type Row = { label: string; value: number }

export const UNSET = 'غير محدد'

/** توزيع مرتب تنازليًا. */
export function countBy<T>(items: T[], keyOf: (item: T) => string | undefined | null): Row[] {
  const map = new Map<string, number>()
  for (const item of items) {
    const key = keyOf(item)?.trim() || UNSET
    map.set(key, (map.get(key) ?? 0) + 1)
  }
  return Array.from(map, ([label, value]) => ({ label, value })).sort(
    (a, b) => b.value - a.value || a.label.localeCompare(b.label, 'ar'),
  )
}

/** مجموع قيمة لكل مفتاح، مرتب تنازليًا. */
export function sumBy<T>(items: T[], keyOf: (item: T) => string | undefined | null, valueOf: (item: T) => number): Row[] {
  const map = new Map<string, number>()
  for (const item of items) {
    const key = keyOf(item)?.trim() || UNSET
    map.set(key, (map.get(key) ?? 0) + valueOf(item))
  }
  return Array.from(map, ([label, value]) => ({ label, value })).sort(
    (a, b) => b.value - a.value || a.label.localeCompare(b.label, 'ar'),
  )
}

/** مفتاح الشهر YYYY-MM لتاريخ. */
export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`

/** اسم الشهر بالعربية مع السنة عند الحاجة (أرقام لاتينية). */
export function monthLabel(key: string, withYear = false) {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('ar-u-nu-latn', withYear ? { month: 'long', year: 'numeric' } : { month: 'long' })
}

/** قائمة مفاتيح الأشهر بدءًا من الشهر الحالي (offset سالب للماضي). */
export function monthKeys(count: number, direction: 'past' | 'future') {
  const now = new Date()
  return Array.from({ length: count }, (_, i) => {
    const step = direction === 'past' ? i - (count - 1) : i
    return monthKey(new Date(now.getFullYear(), now.getMonth() + step, 1))
  })
}
