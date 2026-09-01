const numberFormatterCache = new Map<string, Intl.NumberFormat>()

function numberFormatter(): Intl.NumberFormat {
  let fmt = numberFormatterCache.get('default')
  if (!fmt) {
    fmt = new Intl.NumberFormat('de-DE', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })
    numberFormatterCache.set('default', fmt)
  }
  return fmt
}

/** Formatiert Beträge ohne Währungssymbol (z.B. "1.234,56"). */
/** Normalisiert einen Währungscode auf einen gültigen ISO-4217-Code (z. B. "Euro" → "EUR"). */
export function normalizeCurrencyCode(code?: string | null): string {
  const trimmed = (code ?? '').trim().toUpperCase()
  return /^[A-Z]{3}$/.test(trimmed) ? trimmed : 'EUR'
}

export function formatMoney(value: number, _currency?: string): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return numberFormatter().format(value)
}

export function formatDate(value?: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })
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

export function addDaysInputValue(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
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