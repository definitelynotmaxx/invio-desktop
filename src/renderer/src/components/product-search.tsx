import { useEffect, useMemo, useState } from 'react'
import { PackagePlus, Search } from 'lucide-react'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { apiErrorMessage, fetchProducts } from '@/api'
import type { Product } from '@/api/types'
import { useDebouncedValue } from '@/lib/hooks'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import { formatNumber } from '@/lib/format'

export function ProductSearch({
  onSelect
}: {
  onSelect: (product: Product) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [products, setProducts] = useState<Product[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const debounced = useDebouncedValue(query, 200)

  useEffect(() => {
    if (!open) return
    if (!products) {
      setLoading(true)
      setError(null)
      fetchProducts()
        .then(setProducts)
        .catch((err) => setError(apiErrorMessage(err)))
        .finally(() => setLoading(false))
    }
  }, [open, products])

  const results = useMemo(() => {
    if (!products) return []
    const q = debounced.trim().toLowerCase()
    if (!q) return products.slice(0, 20)
    return products
      .filter(
        (p) => p.name.toLowerCase().includes(q) || (p.sku ?? '').toLowerCase().includes(q)
      )
      .slice(0, 20)
  }, [products, debounced])

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" className="gap-2">
          <PackagePlus className="h-4 w-4" />
          {t.web.products.insertProduct}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="start">
        <div className="p-2">
          <Input
            autoFocus
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setActiveIndex(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActiveIndex((i) => Math.min(i + 1, results.length - 1))
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActiveIndex((i) => Math.max(i - 1, 0))
              } else if (e.key === 'Enter') {
                e.preventDefault()
                const item = results[activeIndex]
                if (item) {
                  onSelect(item)
                  setOpen(false)
                }
              }
            }}
            placeholder={t.web.products.searchPlaceholder}
            className="h-9"
          />
        </div>
        <div className="max-h-60 overflow-y-auto border-t pb-1">
          {loading && (
            <div className="space-y-2 p-2">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          )}
          {error && <p className="p-3 text-sm text-destructive">{error}</p>}
          {!loading && !error && results.length === 0 && (
            <p className="flex items-center gap-2 p-3 text-sm text-muted-foreground">
              <Search className="h-4 w-4" /> {t.web.products.noSearchResults}
            </p>
          )}
          {results.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onMouseEnter={() => setActiveIndex(i)}
              onClick={() => {
                onSelect(p)
                setOpen(false)
              }}
              className={cn(
                'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm',
                i === activeIndex && 'bg-accent text-accent-foreground'
              )}
            >
              <span className="min-w-0">
                <span className="block truncate font-medium">{p.name}</span>
                {p.sku && <span className="block truncate text-xs text-muted-foreground">{p.sku}</span>}
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">
                {formatNumber(p.unitPrice)} {p.unit}
              </span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}