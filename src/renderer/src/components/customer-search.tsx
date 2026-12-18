import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Plus, Search, User } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { apiErrorMessage, fetchCustomers } from '@/api'
import type { Customer } from '@/api/types'
import { useDebouncedValue, useEscape } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import { CustomerFormDialog } from './customer-form-dialog'

function highlight(text: string, query: string): React.JSX.Element {
  const q = query.trim()
  if (!q) return <>{text}</>
  const idx = text.toLowerCase().indexOf(q.toLowerCase())
  if (idx === -1) return <>{text}</>
  return (
    <>
      {text.slice(0, idx)}
      <span className="bg-primary/20 font-medium">{text.slice(idx, idx + q.length)}</span>
      {text.slice(idx + q.length)}
    </>
  )
}

export function CustomerSearch({
  customer,
  onChange
}: {
  customer: Customer | null
  onChange: (customer: Customer) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [all, setAll] = useState<Customer[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const [createOpen, setCreateOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const debouncedQuery = useDebouncedValue(query, 300)
  const canSearch = debouncedQuery.trim().length >= 2

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setAll(await fetchCustomers())
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (open && !all && !loading) void load()
  }, [open, all, loading, load])

  const results = useMemo(() => {
    if (!all) return []
    if (!canSearch) return []
    const q = debouncedQuery.trim().toLowerCase()
    return all
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.email ?? '').toLowerCase().includes(q) ||
          (c.contactName ?? '').toLowerCase().includes(q)
      )
      .slice(0, 20)
  }, [all, canSearch, debouncedQuery])

  useEscape(() => setOpen(false), open && !createOpen)

  const select = (c: Customer): void => {
    onChange(c)
    setQuery('')
    setOpen(false)
  }

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        setOpen(true)
      }
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIndex((i) => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      const item = results[activeIndex]
      if (item) select(item)
    }
  }

  const showHint = !canSearch && open && !loading && !error

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            className="h-9 w-full justify-start gap-2 font-normal"
            onClick={() => {
              setOpen(true)
              setTimeout(() => inputRef.current?.focus(), 0)
            }}
          >
            {customer ? (
              <>
                <User className="h-4 w-4 text-muted-foreground" />
                <span className="truncate">{customer.name}</span>
              </>
            ) : (
              <>
                <Search className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">
                  {t.web.customersExtra.searchTrigger}
                </span>
              </>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent
          className="w-[var(--radix-popover-trigger-width)] p-0"
          align="start"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <div className="p-2">
            <Input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setActiveIndex(0)
              }}
              onKeyDown={onKeyDown}
              placeholder={t.web.customersExtra.searchPlaceholder}
              className="h-9"
            />
          </div>
          <div className="max-h-60 overflow-y-auto pb-1">
            {loading && (
              <div className="space-y-2 p-2">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
            )}
            {error && <p className="p-3 text-sm text-destructive">{error}</p>}
            {showHint && (
              <p className="p-3 text-xs text-muted-foreground">
                {t.web.customersExtra.minChars}
              </p>
            )}
            {canSearch && !loading && !error && results.length === 0 && (
              <p className="p-3 text-sm text-muted-foreground">
                {t.web.customersExtra.noSearchResults}
              </p>
            )}
            {canSearch &&
              !loading &&
              results.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  onMouseEnter={() => setActiveIndex(i)}
                  onClick={() => select(c)}
                  className={cn(
                    'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm',
                    i === activeIndex && 'bg-accent text-accent-foreground'
                  )}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">
                      {highlight(c.name, debouncedQuery)}
                    </span>
                    {(c.email || c.contactName) && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {[c.contactName, c.email].filter(Boolean).join(' · ')}
                      </span>
                    )}
                  </span>
                  {customer?.id === c.id && <Check className="h-4 w-4 shrink-0" />}
                </button>
              ))}
          </div>
          <div className="border-t p-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full justify-start gap-2"
              onClick={() => {
                setOpen(false)
                setCreateOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              {t.web.customersExtra.createNew}
            </Button>
          </div>
        </PopoverContent>
      </Popover>
      <CustomerFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSaved={(c) => {
          select(c)
          setAll((prev) => (prev ? [c, ...prev] : [c]))
        }}
      />
    </>
  )
}