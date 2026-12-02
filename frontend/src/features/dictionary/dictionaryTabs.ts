import { Briefcase, Palette, Printer, Stack, Tag } from '@phosphor-icons/react'
import type { Permission } from '../../shared/data/types'

export const DICTIONARY_TABS: {
  to: string
  label: string
  icon: typeof Stack
  permissions: Permission[]
}[] = [
    { to: '/dictionary/device-types', label: 'أنواع الأجهزة', icon: Stack, permissions: ['dictionary.deviceTypes'] },
    { to: '/dictionary/printer-types', label: 'أنواع الطابعات', icon: Printer, permissions: ['dictionary.printerTypes', 'dictionary.inkColors'] },
    { to: '/dictionary/ink-colors', label: 'ألوان الأحبار', icon: Palette, permissions: ['dictionary.inkColors'] },
    { to: '/dictionary/brands', label: 'الماركات', icon: Tag, permissions: ['dictionary.brands'] },
    { to: '/dictionary/services', label: 'الخدمات والتصنيفات والمزودون', icon: Briefcase, permissions: ['dictionary.services'] },
  ]
