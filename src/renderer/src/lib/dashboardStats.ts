import type { Invoice } from '@/api/types'
import { isCreditNote, signedTotal } from './documents'
import { formatDate } from './format'

export interface StatsDocument {
  id: string
  documentType?: string
  customerId?: string
  customer?: { name?: string; countryCode?: string }
  issueDate?: string | Date
  issue_date?: string
  status?: string
  total?: number
  currency?: string | null
  items?: Array<{ productId?: string; name?: string; quantity?: number; lineTotal?: number }>
}

export interface MonthlySales {
  /** First day of the month, YYYY-MM */
  month: string
  total: number
  count: number
}

export interface CountrySales {
  code: string
  total: number
  count: number
}

export interface CustomerSales {
  id: string
  name: string
  total: number
  count: number
}

export interface ProductSales {
  id: string
  name: string
  quantity: number
  total: number
  count: number
}

export interface WeekdaySales {
  /** 0 = Monday … 6 = Sunday */
  day: number
  total: number
  count: number
}

export interface SalesStats {
  total: number
  monthly: MonthlySales[]
  countries: CountrySales[]
  unknownCountry: { total: number; count: number }
  customers: CustomerSales[]
  products: ProductSales[]
  weekdays: WeekdaySales[]
}

// Drafts are not issued yet and voided documents were cancelled: neither is a sale.
const SALE_STATUSES = new Set(['sent', 'paid', 'complete', 'overdue'])

export function isSale(doc: StatsDocument): boolean {
  return SALE_STATUSES.has(doc.status || '')
}

function issueDateString(doc: StatsDocument): string | null {
  const raw = doc.issue_date ?? doc.issueDate
  if (!raw) return null
  const s = typeof raw === 'string' ? raw : raw.toISOString()
  return /^\d{4}-\d{2}/.test(s) ? s.slice(0, 10) : null
}

function issueMonth(doc: StatsDocument): string | null {
  const s = issueDateString(doc)
  return s ? s.slice(0, 7) : null
}

/** Weekday of the issue date, 0 = Monday … 6 = Sunday. */
export function issueWeekday(doc: StatsDocument): number | null {
  const s = issueDateString(doc)
  if (!s) return null
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s)
  if (!m) return null
  // Use the calendar date as written; parsing with a time zone could shift the day.
  const sunday0 = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))).getUTCDay()
  return (sunday0 + 6) % 7
}

export function documentYear(doc: StatsDocument): number | null {
  const m = issueMonth(doc)
  return m ? Number(m.slice(0, 4)) : null
}

/** Years that contain at least one document, newest first. */
export function availableYears(docs: StatsDocument[]): number[] {
  const years = new Set<number>()
  for (const doc of docs) {
    const y = documentYear(doc)
    if (y) years.add(y)
  }
  return [...years].sort((a, b) => b - a)
}

/** Inclusive list of YYYY-MM keys from `from` to `to`. */
export function monthRange(from: string, to: string): string[] {
  const out: string[] = []
  let y = Number(from.slice(0, 4))
  let m = Number(from.slice(5, 7))
  const endY = Number(to.slice(0, 4))
  const endM = Number(to.slice(5, 7))
  while (y < endY || (y === endY && m <= endM)) {
    out.push(`${y}-${String(m).padStart(2, '0')}`)
    m++
    if (m > 12) {
      m = 1
      y++
    }
  }
  return out
}

/**
 * Aggregates sales for a year (or all time when `year` is null). With a year the
 * monthly series always has 12 entries; for all time it spans the first to the last
 * month with a sale. Credit notes reduce sales and never count as an extra sale.
 */
export function computeSalesStats(docs: StatsDocument[], year: number | null): SalesStats {
  const sales = docs.filter(
    (doc) => isSale(doc) && issueMonth(doc) && (year === null || documentYear(doc) === year)
  )

  const byMonth = new Map<string, MonthlySales>()
  const byCountry = new Map<string, CountrySales>()
  const byCustomer = new Map<string, CustomerSales>()
  const byProduct = new Map<string, ProductSales>()
  const byWeekday = new Map<number, WeekdaySales>()
  const unknownCountry = { total: 0, count: 0 }
  let total = 0

  for (const doc of sales) {
    const amount = signedTotal(doc as Pick<Invoice, 'documentType' | 'total'>)
    const sign = isCreditNote(doc as Pick<Invoice, 'documentType'>) ? -1 : 1
    const n = sign > 0 ? 1 : 0
    total += amount

    const month = issueMonth(doc)!
    const m = byMonth.get(month) || { month, total: 0, count: 0 }
    m.total += amount
    m.count += n
    byMonth.set(month, m)

    const code = (doc.customer?.countryCode || '').trim().toUpperCase()
    if (code) {
      const c = byCountry.get(code) || { code, total: 0, count: 0 }
      c.total += amount
      c.count += n
      byCountry.set(code, c)
    } else {
      unknownCountry.total += amount
      unknownCountry.count += n
    }

    const customerKey = doc.customerId || doc.customer?.name || ''
    if (customerKey) {
      const c = byCustomer.get(customerKey) || {
        id: doc.customerId || '',
        name: doc.customer?.name || '',
        total: 0,
        count: 0
      }
      c.total += amount
      c.count += n
      byCustomer.set(customerKey, c)
    }

    const day = issueWeekday(doc)
    if (day !== null) {
      const d = byWeekday.get(day) || { day, total: 0, count: 0 }
      d.total += amount
      d.count += n
      byWeekday.set(day, d)
    }

    // Free-text items are grouped by their description.
    const seen = new Set<string>()
    for (const item of doc.items || []) {
      const name = (item.name || '').trim()
      const key = item.productId ? `id:${item.productId}` : `name:${name}`
      if (!item.productId && !name) continue
      const p = byProduct.get(key) || {
        id: item.productId || '',
        name,
        quantity: 0,
        total: 0,
        count: 0
      }
      p.quantity += sign * (item.quantity || 0)
      p.total += sign * (item.lineTotal || 0)
      if (!seen.has(key)) {
        p.count += n
        seen.add(key)
      }
      byProduct.set(key, p)
    }
  }

  let months: string[]
  if (year !== null) {
    months = monthRange(`${year}-01`, `${year}-12`)
  } else if (byMonth.size) {
    const keys = [...byMonth.keys()].sort()
    months = monthRange(keys[0], keys[keys.length - 1])
  } else {
    months = []
  }

  const byTotal = (a: { total: number }, b: { total: number }): number => b.total - a.total

  return {
    total,
    monthly: months.map((month) => byMonth.get(month) || { month, total: 0, count: 0 }),
    countries: [...byCountry.values()].sort(byTotal),
    unknownCountry,
    customers: [...byCustomer.values()].sort(byTotal),
    products: [...byProduct.values()].sort(byTotal),
    weekdays: [...byWeekday.values()].sort((a, b) => b.total - a.total || a.day - b.day)
  }
}

/** Localized weekday name, 0 = Monday … 6 = Sunday. */
export function weekdayName(day: number, locale?: string): string {
  // 2024-01-01 was a Monday.
  const date = new Date(Date.UTC(2024, 0, 1 + day))
  try {
    return new Intl.DateTimeFormat([locale || 'en', 'en'], {
      weekday: 'long',
      timeZone: 'UTC'
    }).format(date)
  } catch {
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][day] || ''
  }
}

/** Localized short month label for a YYYY-MM key. */
export function monthLabel(month: string, locale?: string): string {
  const [y, m] = month.split('-').map(Number)
  const date = new Date(Date.UTC(y, (m || 1) - 1, 1))
  try {
    return new Intl.DateTimeFormat([locale || 'en', 'en'], { month: 'short', timeZone: 'UTC' }).format(
      date
    )
  } catch {
    return month
  }
}

export { formatDate }
