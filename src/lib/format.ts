import type { CurrencyCode } from '../types'

const MONTH_NAMES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
]

export function formatMoney(amount: number, currency: CurrencyCode = 'COP', showSign = false): string {
  const abs = Math.abs(Math.round(amount))
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(abs)

  const symbol = currency === 'EUR' ? '€' : '$'
  const sign = amount < 0 ? '-' : showSign && amount > 0 ? '+' : ''
  return `${sign}${symbol}${formatted}`
}

export function getMonthLabel(yearMonth: string): string {
  const [yearStr, monthStr] = yearMonth.split('-')
  const monthIdx = Number(monthStr) - 1
  const nowYear = new Date().getFullYear()
  const name = MONTH_NAMES[monthIdx] ?? yearMonth
  return Number(yearStr) === nowYear ? name : `${name} ${yearStr}`
}

export function getCurrentYearMonth(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  return `${y}-${m}`
}

export function getRecentMonths(count = 12): string[] {
  const result: string[] = []
  const now = new Date()
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    result.push(`${y}-${m}`)
  }
  return result
}

export function formatShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number)
  if (!y || !m || !d) return isoDate
  const month = MONTH_NAMES[m - 1]?.slice(0, 3) ?? ''
  return `${d} ${month}`
}

export function todayISO(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}
