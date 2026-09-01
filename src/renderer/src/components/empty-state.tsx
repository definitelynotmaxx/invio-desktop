import { Inbox } from 'lucide-react'
import { cn } from '@/lib/utils'

export function EmptyState({
  title,
  description,
  className
}: {
  title: string
  description?: string
  className?: string
}): React.JSX.Element {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-2 py-12 text-center text-muted-foreground',
        className
      )}
    >
      <Inbox className="h-10 w-10 opacity-40" />
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description && <p className="max-w-sm text-xs">{description}</p>}
    </div>
  )
}