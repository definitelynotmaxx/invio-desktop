import { useState, useEffect } from 'react'
import { cn } from '@/lib/utils'

/** Parsiert deutsche/englische Dezimaltrennzeichen ("1.234,56" oder "1234.56" oder "5,99"). */
export function parseDecimal(value: string): number {
  if (!value || value.trim() === '') return 0
  let clean = value.trim()
  if (clean.includes(',') && clean.includes('.')) {
    clean = clean.replace(/\./g, '').replace(',', '.')
  } else if (clean.includes(',')) {
    clean = clean.replace(',', '.')
  }
  const num = Number(clean)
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
  const [text, setText] = useState<string>(() => (value === 0 ? '' : String(value).replace('.', ',')))

  useEffect(() => {
    const currentParsed = parseDecimal(text)
    if (currentParsed !== value) {
      setText(value === 0 ? '' : String(value).replace('.', ','))
    }
  }, [value])

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    const raw = e.target.value
    if (raw !== '' && !/^-?[\d.,]*$/.test(raw)) return
    setText(raw)
    const num = parseDecimal(raw)
    onChange(num)
  }

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>): void => {
    if (props.onBlur) props.onBlur(e)
    const num = parseDecimal(text)
    setText(num === 0 ? '' : String(num).replace('.', ','))
  }

  return (
    <input
      {...props}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      placeholder={placeholder}
      value={text}
      onChange={handleChange}
      onBlur={handleBlur}
      className={cn(
        'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
    />
  )
}