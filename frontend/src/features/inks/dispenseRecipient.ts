import { OTHER } from '../../shared/data/options'
import type { Classification, DepartmentItem, EmployeeItem } from '../../shared/data/types'

export interface DispenseRecipientValue {
  scope: Classification
  department: string
  customDepartment: string
  employee: string
  customEmployee: string
  sendEmployeeEmail?: boolean
  recipientEmail?: string
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function createInitialRecipientState(
  departments: DepartmentItem[],
  employees: EmployeeItem[],
  defaultScope: Classification = 'shared',
  defaultDepartment = '',
): DispenseRecipientValue {
  const firstDept = defaultDepartment || departments[0]?.name || OTHER
  const deptEmps = firstDept === OTHER ? employees : employees.filter((e) => e.department === firstDept)
  return {
    scope: defaultScope,
    department: firstDept,
    customDepartment: '',
    employee: deptEmps[0]?.name ?? OTHER,
    customEmployee: '',
    sendEmployeeEmail: false,
    recipientEmail: '',
  }
}

export function resolveDispenseRecipient(val: DispenseRecipientValue): {
  department: string
  scope: Classification
  recipientName: string | null
  recipientEmail: string | null
  error?: string
} {
  const department = val.department === OTHER ? val.customDepartment.trim() : val.department.trim()
  if (!department) {
    return { department: '', scope: val.scope, recipientName: null, recipientEmail: null, error: 'يرجى تحديد الإدارة المستلمة.' }
  }
  const emailTrimmed = (val.recipientEmail ?? '').trim().toLowerCase()
  if (val.sendEmployeeEmail) {
    if (!emailTrimmed || !EMAIL_RE.test(emailTrimmed)) {
      return {
        department,
        scope: val.scope,
        recipientName: null,
        recipientEmail: null,
        error: 'يرجى إدخال بريد إلكتروني صحيح للموظف.',
      }
    }
  }
  const recipientEmail = val.sendEmployeeEmail ? emailTrimmed : null

  if (val.scope === 'shared') {
    return { department, scope: 'shared', recipientName: null, recipientEmail }
  }
  const recipientName = val.employee === OTHER ? val.customEmployee.trim() : val.employee.trim()
  if (!recipientName) {
    return { department, scope: 'personal', recipientName: null, recipientEmail, error: 'يرجى تحديد اسم الموظف المستلم.' }
  }
  return { department, scope: 'personal', recipientName, recipientEmail }
}
