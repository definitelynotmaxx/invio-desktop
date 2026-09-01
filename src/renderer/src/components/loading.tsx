import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Loading({
  label = 'Lädt…',
  className,
  size = 'md'
}: {
  label?: string
  className?: string
  size?: 'sm' | 'md' | 'lg'
}): React.JSX.Element {
  return (
    <div className={cn('flex items-center justify-center gap-2 text-muted-foreground', className)}>
      <Loader2 className={cn('animate-spin', size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-8 w-8' : 'h-5 w-5')} />
      <span className="text-sm">{label}</span>
    </div>
  )
}

export function PageLoading(): React.JSX.Element {
  return (
    <div className="flex h-full min-h-[50vh] items-center justify-center">
      <Loading label="Daten werden geladen…" size="lg" />
    </div>
  )
}