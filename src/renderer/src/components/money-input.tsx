import { cn } from '@/lib/utils'

/** Parsiert deutsche/englische Dezimaltrennzeichen ("1.234,56" oder "1234.56"). */
export function parseDecimal(value: string): number {
  if (!value || value.trim() === '') return 0
  const normalized = value
    .replace(/\./g, '')
    .replace(',', '.')
    .trim()
  const num = Number(normalized)
  return Number.isFinite(num) ? num : 0
}

export function decimalInputValue(value: number): string {
  if (value === 0) return ''
  return String(value).replace('.', ',')
}

export function MoneyInput({
  value,
  onChange,
  className,
  placeholder = '0,00',
  ...props
}: Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> & {
  value: number
  onChange: (value: number) => void
}): React.JSX.Element {
  return (
    <input
      {...props}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder={placeholder}
      value={value === 0 ? '' : String(value).replace('.', ',')}
      onChange={(e) => onChange(parseDecimal(e.target.value))}
      className={cn(
        'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
    />
  )
}