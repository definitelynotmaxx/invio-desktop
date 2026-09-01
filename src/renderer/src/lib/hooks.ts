import { useCallback, useEffect, useRef, useState } from 'react'
import { useConfigStore } from '@/store/configStore'

/** Debounced value für Live-Suche (z.B. Kundensuche). */
export function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

/** Tastatur-Escape-Handler für Modals. */
export function useEscape(handler: () => void, active = true): void {
  const handlerRef = useRef(handler)
  handlerRef.current = handler
  useEffect(() => {
    if (!active) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') handlerRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [active])
}

/** System-Dark-Mode (System-Default). */
export function useSystemTheme(): 'light' | 'dark' {
  const get = (): 'light' | 'dark' =>
    window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  const [theme, setTheme] = useState<'light' | 'dark'>(get)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (e: MediaQueryListEvent): void => setTheme(e.matches ? 'dark' : 'light')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return theme
}

/** Wendet das gespeicherte Theme (light/dark/system) auf das Dokument an. */
export function useAppTheme(): void {
  const theme = useConfigStore((s) => s.theme)
  const systemDark = useSystemTheme()
  useEffect(() => {
    const dark = theme === 'system' ? systemDark === 'dark' : theme === 'dark'
    document.documentElement.classList.toggle('dark', dark)
  }, [theme, systemDark])
}

/** Einfacher Async-Hook mit Loading/Error-State. */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): {
  data: T | null
  loading: boolean
  error: string | null
  reload: () => void
} {
  const [data, setData] = useState<T | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  const fnRef = useRef(fn)
  fnRef.current = fn

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    fnRef.current().then(
      (result) => {
        if (!cancelled) {
          setData(result)
          setLoading(false)
        }
      },
      (err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : String(err))
          setLoading(false)
        }
      }
    )
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick])

  const reload = useCallback(() => setTick((t) => t + 1), [])
  return { data, loading, error, reload }
}