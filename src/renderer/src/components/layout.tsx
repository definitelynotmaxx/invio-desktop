import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  FileText,
  FileCheck2,
  Users,
  Settings,
  ChevronUp,
  Landmark,
  Package,
  LayoutTemplate,
  ShieldCheck,
  CalendarDays,
  Puzzle,
  type LucideIcon
} from 'lucide-react'
import { displayName } from '@/store/configStore'
import { useAuthStore, useCan } from '@/store/authStore'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/lib/i18n'
import { usePluginSidebarEntries } from '@/plugins'
import invioLogo from '@/assets/invio.png'

const PLUGIN_ICONS: Record<string, LucideIcon> = {
  calendar: CalendarDays,
  puzzle: Puzzle,
  file: FileText,
  list: FileCheck2,
  settings: Settings,
  users: Users,
  products: Package,
  templates: LayoutTemplate,
  finances: Landmark,
  dashboard: LayoutDashboard
}

export function AppLayout(): React.JSX.Element {
  const authenticated = useAuthStore((s) => s.authenticated)
  const navigate = useNavigate()
  const { t } = useTranslation()
  const can = useCan()
  const pluginEntries = usePluginSidebarEntries()

  const navItems: Array<{ to: string; label: string; icon: LucideIcon; end?: boolean }> = []
  if (can('invoices', 'read')) {
    navItems.push({ to: '/', label: t.nav.dashboard, icon: LayoutDashboard, end: true })
    navItems.push({ to: '/invoices', label: t.nav.invoices, icon: FileText })
  }
  if (can('quotes', 'read')) {
    navItems.push({ to: '/quotes', label: t.web.nav.quotes, icon: FileCheck2 })
  }
  if (can('customers', 'read')) {
    navItems.push({ to: '/customers', label: t.nav.customers, icon: Users })
  }
  if (can('products', 'read')) {
    navItems.push({ to: '/products', label: t.web.nav.products, icon: Package })
  }
  if (can('templates', 'read')) {
    navItems.push({ to: '/templates', label: t.web.nav.templates, icon: LayoutTemplate })
  }
  if (can('invoices', 'read')) {
    navItems.push({ to: '/finances', label: t.nav.finances, icon: Landmark })
  }
  if (can('users', 'read')) {
    navItems.push({ to: '/users', label: t.web.nav.users, icon: ShieldCheck })
  }
  navItems.push({ to: '/settings', label: t.nav.settings, icon: Settings })

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <aside className="flex w-56 shrink-0 flex-col border-r bg-sidebar">
        <div className="flex items-center gap-3 border-b px-4 py-4">
          <img
            src={invioLogo}
            alt="Invio"
            className="h-9 w-9 shrink-0 rounded-lg object-contain shadow-sm"
          />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold leading-tight">Invio Desktop</p>
            <p className="truncate text-xs leading-tight text-muted-foreground">
              {t.nav.subtitle}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-2 py-3">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground'
                )
              }
            >
              <item.icon className="h-[18px] w-[18px] shrink-0" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          ))}

          {pluginEntries.length > 0 && (
            <>
              <div className="my-3 border-t" />
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {t.web.nav.plugins}
              </p>
              {pluginEntries.map((entry) => {
                const Icon = (entry.icon && PLUGIN_ICONS[entry.icon]) || Puzzle
                return (
                  <NavLink
                    key={`${entry.pluginId}:${entry.path}`}
                    to={entry.path}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                          : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground'
                      )
                    }
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0" />
                    <span className="truncate">{entry.label}</span>
                  </NavLink>
                )
              })}
            </>
          )}
        </nav>

        <div className="border-t px-3 py-3">
          <button
            type="button"
            onClick={() => navigate('/account')}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-sidebar-accent/60"
            title={t.nav.account}
          >
            <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/15 text-xs font-semibold text-primary">
              {displayName()
                .split(/\s+/)
                .map((p) => p[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
              <span
                className={cn(
                  'absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-sidebar transition-colors',
                  authenticated ? 'bg-emerald-500' : 'bg-muted-foreground/50'
                )}
              />
            </span>
            <span className="min-w-0 flex-1 truncate text-left font-medium">
              {displayName()}
            </span>
            <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />
          </button>
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-6xl px-6 py-6">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
