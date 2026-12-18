import { useConfigStore } from '@/store/configStore'

function getLocale(): string {
  const lang = useConfigStore.getState().language
  return lang === 'en' ? 'en-US' : 'de-DE'
}

export function normalizeCurrencyCode(code?: string | null): string {
  const trimmed = (code ?? '').trim().toUpperCase()
  return /^[A-Z]{3}$/.test(trimmed) ? trimmed : 'EUR'
}

export function formatMoney(value: number, currency?: string): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '–'
  const locale = getLocale()
  const code = normalizeCurrencyCode(currency)
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value)
  } catch {
    return `${new Intl.NumberFormat(locale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value)} ${code}`
  }
}

export function formatNumber(value: number, locale?: string): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '–'
  try {
    return new Intl.NumberFormat(locale ?? getLocale(), { maximumFractionDigits: 2 }).format(value)
  } catch {
    return String(value)
  }
}

/**
 * Formats a date according to the app language or an optional server `dateFormat`
 * (`YYYY-MM-DD` or `DD.MM.YYYY`).
 */
export function formatDate(value?: string | null, dateFormat?: string | null): string {
  if (!value) return '–'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  if (dateFormat === 'YYYY-MM-DD') {
    const y = date.getFullYear()
    const m = String(date.getMonth() + 1).padStart(2, '0')
    const d = String(date.getDate()).padStart(2, '0')
    return `${y}-${m}-${d}`
  }
  if (dateFormat === 'DD.MM.YYYY') {
    const d = String(date.getDate()).padStart(2, '0')
    const m = String(date.getMonth() + 1).padStart(2, '0')
    return `${d}.${m}.${date.getFullYear()}`
  }
  const locale = getLocale()
  return date.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export function toDateInputValue(value?: string | null): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function todayInputValue(): string {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function addDaysInputValue(days: number, from?: string): string {
  const date = from ? new Date(from) : new Date()
  if (Number.isNaN(date.getTime())) date.setTime(Date.now())
  date.setDate(date.getDate() + days)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function daysBetween(from?: string | null, to?: string | null): number | null {
  if (!from || !to) return null
  const a = new Date(from)
  const b = new Date(to)
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null
  return Math.round((b.getTime() - a.getTime()) / 86_400_000)
}

export function isOverdue(invoice: { status: string; dueDate?: string | null }): boolean {
  if (invoice.status !== 'sent' && invoice.status !== 'draft') return false
  if (!invoice.dueDate) return false
  return new Date(invoice.dueDate).getTime() < Date.now()
}

export function isSameMonth(date: Date, reference: Date): boolean {
  return (
    date.getFullYear() === reference.getFullYear() && date.getMonth() === reference.getMonth()
  )
}

/**
 * Resolves placeholders in server-configured payment terms:
 * `{DUE_DATE}` → formatted due date, `{DAYS}` → payment term in days.
 */
export function resolvePaymentTerms(
  text: string | undefined | null,
  opts: { issueDate?: string | null; dueDate?: string | null; language?: string; dateFormat?: string | null }
): string {
  if (!text) return ''
  const days = daysBetween(opts.issueDate, opts.dueDate)
  const dueLabel = formatDate(opts.dueDate, opts.dateFormat)
  return text
    .replace(/\{DUE_DATE\}/g, dueLabel)
    .replace(/\{DAYS\}/g, days === null ? '' : String(days))
}

export function localeForLanguage(language: string): string {
  return language === 'en' ? 'en-US' : 'de-DE'
}
