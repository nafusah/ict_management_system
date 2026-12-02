import type { InkColor, InkColorItem } from '../../shared/data/types'

export function findColorIdsByPreset(
  inkColors: InkColorItem[],
  preset: 'mono' | 'cmyk',
): InkColor[] {
  const matchOne = (needles: string[]) =>
    inkColors.find((c) => {
      const hay = `${c.id} ${c.code ?? ''} ${c.name}`.toLowerCase()
      return needles.some((n) => hay.includes(n))
    })?.id

  const black = matchOne(['black', 'أسود', 'اسود', 'clr-001', 'k']) ?? inkColors[0]?.id
  if (preset === 'mono') {
    return black ? [black] : []
  }

  const cyan = matchOne(['cyan', 'أزرق', 'ازرق', 'سماوي', 'clr-002', 'c'])
  const magenta = matchOne(['magenta', 'أحمر', 'احمر', 'وردي', 'قرمزي', 'clr-003', 'm'])
  const yellow = matchOne(['yellow', 'أصفر', 'اصفر', 'clr-004', 'y'])

  const list = [black, cyan, magenta, yellow].filter((id): id is InkColor => Boolean(id))
  const unique = Array.from(new Set(list))
  return unique.length > 0 ? unique : inkColors.slice(0, 4).map((c) => c.id)
}
