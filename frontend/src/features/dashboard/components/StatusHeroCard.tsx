/*
 * From Uiverse.io by mahiatlinux - https://uiverse.io/mahiatlinux/loud-fox-60
 * MIT License, Copyright (c) Praashoo7 (Prashant), mahiatlinux (Maheswar Kumar)
 *
 * مُكيّفة لهوية النظام: بطاقة أمامية بالرقم الرئيسي، وخلفها لوح يمتد للأسفل عند المرور
 * أو التركيز ليكشف أربعة مؤشرات وشريط الحالة الملوّن. على شاشات اللمس يظهر اللوح مفتوحًا دائمًا.
 */
import type { ComponentType, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Illustration } from '../../../shared/components/Illustrations'
import { Skeleton } from '../../../shared/components/Skeleton'
import { cx } from '../../../shared/lib/cx'

export type HeroTone = 'green' | 'amber' | 'red'

export interface HeroMetric {
  label: string
  value: ReactNode
  icon: ComponentType<{ className?: string }>
}

const TONES: Record<HeroTone, string> = {
  green: 'bg-emerald-500 text-slate-950',
  amber: 'bg-signal text-slate-950',
  red: 'bg-red-600 text-white',
}

export function StatusHeroCard({
  to,
  svg,
  svgLabel,
  value,
  label,
  metrics,
  status,
  tone,
  loading = false,
}: {
  to?: string
  svg: string
  svgLabel: string
  value: number
  label: string
  metrics: HeroMetric[]
  status: string
  tone: HeroTone
  loading?: boolean
}) {
  const front = (
    <div className="flex items-center gap-4">
      <div className="min-w-0 flex-1">
        {loading ? (
          <Skeleton className="h-12 w-24" />
        ) : (
          <div className="text-5xl leading-none font-extrabold text-slate-900 tabular-nums">{value}</div>
        )}
        <div className="mt-2 text-base font-bold text-slate-900">{label}</div>
      </div>
      <Illustration svg={svg} label={svgLabel} className="h-24 w-32 shrink-0" />
    </div>
  )

  const frontClass = cx(
    'relative z-10 block rounded-[25px] bg-white p-5 shadow-xs transition-colors duration-400 ease-in-out',
    'group-hover/hero:bg-slate-50',
  )

  return (
    <div className="group/hero relative z-0 hover:z-30 focus-within:z-30">
      {to ? (
        <Link
          to={to}
          className={cx(frontClass, 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900')}
        >
          {front}
        </Link>
      ) : (
        <div className={frontClass}>{front}</div>
      )}

      {/* اللوح الخلفي: بنفس ارتفاع البطاقة، ويمتد للأسفل ليكشف المؤشرات */}
      <div
        className={cx(
          'absolute inset-x-3 top-0 h-full overflow-hidden rounded-[35px] bg-slate-200/80',
          'transition-[height] duration-400 ease-in-out motion-reduce:transition-none',
          'group-hover/hero:h-[calc(100%+10.5rem)] group-focus-within/hero:h-[calc(100%+10.5rem)]',
          'pointer-coarse:relative pointer-coarse:inset-x-auto pointer-coarse:mx-3 pointer-coarse:-mt-6 pointer-coarse:h-auto pointer-coarse:pt-6',
        )}
      >
        <div className="absolute inset-x-0 bottom-0 flex h-[10.5rem] flex-col pointer-coarse:static">
          <dl className="grid flex-1 grid-cols-2 content-center gap-x-4 gap-y-3 px-5 py-3">
            {metrics.map((m) => (
              <div key={m.label} className="flex items-center gap-2.5">
                <m.icon className="size-5 shrink-0 text-cobalt" />
                <div className="min-w-0">
                  <dt className="truncate text-[11px] text-slate-500">{m.label}</dt>
                  <dd className="text-sm font-bold text-slate-900 tabular-nums">{loading ? '—' : m.value}</dd>
                </div>
              </div>
            ))}
          </dl>
          <div
            className={cx(
              'flex h-9 shrink-0 items-center justify-center px-4 text-sm font-bold transition-colors duration-400',
              TONES[tone],
            )}
          >
            {loading ? '...' : status}
          </div>
        </div>
      </div>
    </div>
  )
}
