import {
  Component,
  useEffect,
  useSyncExternalStore,
  type ComponentType,
  type ErrorInfo,
  type ReactNode
} from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Puzzle, RefreshCw } from 'lucide-react'
import { api } from '@/api/client'
import type { Action, Resource, UserMe } from '@/api/types'
import { baseUrl } from '@/store/configStore'
import { hasPermission, useAuthStore } from '@/store/authStore'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'
import { discoverPlugins } from './registry'
import type {
  PluginComponent,
  PluginContext,
  PluginDefinition,
  PluginEventName,
  PluginInvoiceEvent,
  PluginCustomerEvent,
  PluginManifest,
  PluginPageComponent,
  PluginRecord,
  PluginSlotPropsMap,
  PluginUi
} from './types'

const DISABLED_KEY = 'invio_plugins_disabled'
const CONFIG_PREFIX = 'invio_plugin_config:'

interface ActivePlugin {
  record: PluginRecord
  manifest: PluginManifest
  definition: PluginDefinition
  ctx: PluginContext
  readyEmitted: boolean
}

let activePlugins: ActivePlugin[] = []
let version = 0
const listeners = new Set<() => void>()
let navigatorBridge: ((path: string) => void) | null = null

function notifyListeners(): void {
  version += 1
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getVersion(): number {
  return version
}

/** Re-renders the calling component whenever the plugin runtime changes. */
export function usePluginVersion(): number {
  return useSyncExternalStore(subscribe, getVersion, getVersion)
}

function loadDisabledIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DISABLED_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((id): id is string => typeof id === 'string'))
    }
  } catch {
    /* corrupt value is treated as empty */
  }
  return new Set()
}

function saveDisabledIds(ids: Set<string>): void {
  localStorage.setItem(DISABLED_KEY, JSON.stringify([...ids]))
}

export function isPluginDisabledByUser(id: string): boolean {
  return loadDisabledIds().has(id)
}

export function setPluginDisabledByUser(id: string, disabled: boolean): void {
  const ids = loadDisabledIds()
  if (disabled) ids.add(id)
  else ids.delete(id)
  saveDisabledIds(ids)
  notifyListeners()
}

function parsePermission(permission: string): { resource: Resource; action: Action } {
  const [resource, action] = permission.split(':') as [Resource, Action]
  return { resource, action }
}

/** Returns the reason a plugin is blocked by missing permissions, or null. */
export function missingPermissions(
  manifest: PluginManifest,
  user: UserMe | null
): string[] {
  if (!user) return []
  return (manifest.permissions ?? []).filter((permission) => {
    const { resource, action } = parsePermission(permission)
    return !hasPermission(user, resource, action)
  })
}

export interface PluginStatusInfo {
  record: PluginRecord
  userDisabled: boolean
  blockedReason: string | null
  effectiveEnabled: boolean
  runtimeError: string | null
}

const runtimeErrors = new Map<string, string>()

export function usePluginStatuses(): PluginStatusInfo[] {
  usePluginVersion()
  const user = useAuthStore((s) => s.user)
  return discoverPlugins().map((record) => {
    const userDisabled = isPluginDisabledByUser(record.id)
    let blockedReason: string | null = null
    if (!record.error && record.manifest) {
      const missing = missingPermissions(record.manifest, user)
      if (missing.length > 0) {
        blockedReason = `Fehlende Berechtigung: ${missing.join(', ')}`
      }
    }
    const effectiveEnabled =
      !record.error && !userDisabled && !blockedReason && Boolean(record.definition)
    return {
      record,
      userDisabled,
      blockedReason,
      effectiveEnabled,
      runtimeError: runtimeErrors.get(record.id) ?? null
    }
  })
}

/** Routes of currently active plugins. */
export function usePluginRoutes(): Array<{
  pluginId: string
  pluginName: string
  ctx: PluginContext
  path: string
  component: PluginPageComponent
  sidebarLabel?: string
  sidebarIcon?: string
}> {
  usePluginVersion()
  return activePlugins.flatMap((plugin) =>
    (plugin.definition.routes ?? []).map((route) => ({
      pluginId: plugin.manifest.id,
      pluginName: plugin.manifest.name,
      ctx: plugin.ctx,
      path: route.path,
      component: route.component,
      sidebarLabel: route.sidebarLabel,
      sidebarIcon: route.sidebarIcon
    }))
  )
}

/** Sidebar entries of active plugins (routes with a sidebar label). */
export function usePluginSidebarEntries(): Array<{
  pluginId: string
  path: string
  label: string
  icon?: string
}> {
  usePluginVersion()
  return activePlugins.flatMap((plugin) =>
    (plugin.definition.routes ?? [])
      .filter((route) => Boolean(route.sidebarLabel))
      .map((route) => ({
        pluginId: plugin.manifest.id,
        path: route.path,
        label: route.sidebarLabel as string,
        icon: route.sidebarIcon
      }))
  )
}

function createContext(manifest: PluginManifest): PluginContext {
  const pluginId = manifest.id
  const prefix = `[plugin:${pluginId}]`

  const storage: PluginContext['storage'] = {
    get: async <T = unknown>(key: string): Promise<T | null> => {
      const server = baseUrl()
      if (!server) return null
      const res = await window.api.pluginStorage.get({ pluginId, baseUrl: server, key })
      return (res.value ?? null) as T | null
    },
    set: async <T = unknown>(key: string, value: T): Promise<void> => {
      const server = baseUrl()
      if (!server) throw new Error('No server configured')
      await window.api.pluginStorage.set({ pluginId, baseUrl: server, key, value })
    },
    delete: async (key: string): Promise<void> => {
      const server = baseUrl()
      if (!server) return
      await window.api.pluginStorage.delete({ pluginId, baseUrl: server, key })
    },
    list: async (): Promise<string[]> => {
      const server = baseUrl()
      if (!server) return []
      const res = await window.api.pluginStorage.list({ pluginId, baseUrl: server })
      return res.keys
    }
  }

  const config: PluginContext['config'] = {
    get: <T = Record<string, unknown>>(): T => {
      try {
        const raw = localStorage.getItem(`${CONFIG_PREFIX}${pluginId}`)
        const parsed: unknown = raw ? JSON.parse(raw) : {}
        return (parsed && typeof parsed === 'object' ? parsed : {}) as T
      } catch {
        return {} as T
      }
    },
    set: (patch: Record<string, unknown>): void => {
      const current = config.get<Record<string, unknown>>()
      localStorage.setItem(
        `${CONFIG_PREFIX}${pluginId}`,
        JSON.stringify({ ...current, ...patch })
      )
    }
  }

  const log: PluginContext['log'] = {
    info: (...args: unknown[]) => console.info(prefix, ...args),
    warn: (...args: unknown[]) => console.warn(prefix, ...args),
    error: (...args: unknown[]) => console.error(prefix, ...args)
  }

  const notify: PluginContext['notify'] = {
    success: (message: string) => toast.success(message),
    error: (message: string) => toast.error(message),
    info: (message: string) => toast.info(message),
    loading: (message: string) => toast.loading(message),
    dismiss: (id?: string | number) => toast.dismiss(id)
  }

  const navigation: PluginContext['navigation'] = {
    navigate: (path: string): void => {
      if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//')) return
      navigatorBridge?.(path)
    },
    openExternal: async (url: string): Promise<void> => {
      if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
        throw new Error('Only http(s) URLs may be opened externally')
      }
      await window.api.shell.openExternal(url)
    }
  }

  const ui = {
    Button,
    Card,
    CardHeader,
    CardTitle,
    CardDescription,
    CardContent,
    Input,
    Label,
    Textarea,
    Badge,
    Separator,
    Checkbox,
    Select,
    SelectTrigger,
    SelectContent,
    SelectItem,
    SelectValue,
    Tabs,
    TabsList,
    TabsTrigger,
    TabsContent,
    Table,
    TableHeader,
    TableBody,
    TableRow,
    TableHead,
    TableCell,
    ScrollArea,
    cn
  } as unknown as PluginUi

  return {
    pluginId,
    manifest,
    get serverUrl(): string {
      return baseUrl()
    },
    api,
    storage,
    config,
    notify,
    log,
    navigation,
    ui
  }
}

function reportPluginError(pluginId: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error)
  runtimeErrors.set(pluginId, message)
  console.error(`[plugin:${pluginId}] ${message}`, error)
  try {
    toast.error(`Plugin-Fehler (${pluginId}): ${message}`)
  } catch {
    /* ignore */
  }
}

function reconcile(user: UserMe | null): void {
  const records = discoverPlugins()
  const disabled = loadDisabledIds()
  const desired = records.filter((record) => {
    if (record.error || !record.manifest || !record.definition) return false
    if (disabled.has(record.id)) return false
    return missingPermissions(record.manifest, user).length === 0
  })

  let changed = false
  // Deactivate plugins that are no longer enabled
  const stillActive: ActivePlugin[] = []
  for (const plugin of activePlugins) {
    const stillWanted = desired.some((r) => r.id === plugin.manifest.id)
    if (!stillWanted) {
      changed = true
      const deactivate = plugin.definition.deactivate
      if (typeof deactivate === 'function') {
        Promise.resolve()
          .then(() => deactivate())
          .catch((err: unknown) => {
            console.error(`[plugin:${plugin.manifest.id}] deactivate failed`, err)
          })
      }
    } else {
      stillActive.push(plugin)
    }
  }
  activePlugins = stillActive

  for (const record of desired) {
    if (activePlugins.some((p) => p.manifest.id === record.id)) continue
    const manifest = record.manifest as PluginManifest
    const definition = record.definition as PluginDefinition
    const ctx = createContext(manifest)
    const entry: ActivePlugin = { record, manifest, definition, ctx, readyEmitted: false }
    activePlugins = [...activePlugins, entry]
    changed = true
    if (runtimeErrors.has(manifest.id)) runtimeErrors.delete(manifest.id)

    Promise.resolve()
      .then(() => definition.activate?.(ctx))
      .catch((err: unknown) => reportPluginError(manifest.id, err))
      .finally(() => {
        if (entry.readyEmitted) return
        entry.readyEmitted = true
        try {
          const hook = definition.hooks?.onAppReady
          if (typeof hook === 'function') {
            Promise.resolve(hook(ctx)).catch((err: unknown) => reportPluginError(manifest.id, err))
          }
        } catch (err) {
          reportPluginError(manifest.id, err)
        }
      })
  }

  if (changed) notifyListeners()
}

/** Mount inside the router: reconciles enabled plugins and owns the navigation bridge. */
export function PluginRuntimeProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const changeVersion = usePluginVersion()

  useEffect(() => {
    navigatorBridge = (path: string) => navigate(path)
    return () => {
      if (navigatorBridge) navigatorBridge = null
    }
  }, [navigate])

  useEffect(() => {
    reconcile(user)
  }, [user, changeVersion])

  return <>{children}</>
}

/** Emits a plugin hook to every active plugin. Fire-and-forget: errors never reach the caller. */
export function emitPluginEvent<K extends Exclude<PluginEventName, 'onAppReady'>>(
  event: K,
  payload: K extends 'onCustomerCreated' ? PluginCustomerEvent : PluginInvoiceEvent
): void {
  for (const plugin of activePlugins) {
    const handler = plugin.definition.hooks?.[event] as
      | ((p: unknown, ctx: PluginContext) => void | Promise<void>)
      | undefined
    if (typeof handler !== 'function') continue
    try {
      Promise.resolve(handler(payload, plugin.ctx)).catch((err: unknown) =>
        reportPluginError(plugin.manifest.id, err)
      )
    } catch (err) {
      reportPluginError(plugin.manifest.id, err)
    }
  }
}

/** Direct access to active plugin contexts (used by tests/diagnostics, not required for UI). */
export function getActivePlugins(): Array<{ id: string; ctx: PluginContext }> {
  return activePlugins.map((p) => ({ id: p.manifest.id, ctx: p.ctx }))
}

interface BoundaryProps {
  pluginId: string
  pluginName: string
  children: ReactNode
}

interface BoundaryState {
  error: Error | null
}

/** Isolates a single plugin UI so crashes never take down the app shell. */
export class PluginErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(
      `[plugin:${this.props.pluginId}] UI-Fehler in "${this.props.pluginName}": ${error.message}`,
      info.componentStack
    )
    toast.error(`Plugin-Fehler (${this.props.pluginId}): ${error.message}`)
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm text-destructive">
              <Puzzle className="h-4 w-4" />
              {this.props.pluginName}
            </CardTitle>
            <CardDescription className="text-xs">
              Das Plugin ist abgestürzt. Der Fehler wurde protokolliert; der Rest der App läuft weiter.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="break-words text-xs text-destructive">
              {this.state.error.message || String(this.state.error)}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => this.setState({ error: null })}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Erneut versuchen
            </Button>
          </CardContent>
        </Card>
      )
    }
    return this.props.children
  }
}

type SlotComponentMap = {
  [K in keyof PluginSlotPropsMap]: Array<PluginComponent<PluginSlotPropsMap[K]>>
}

/** True when at least one active plugin contributes a component to the named slot. */
export function useHasPluginSlot(name: keyof PluginSlotPropsMap): boolean {
  usePluginVersion()
  return activePlugins.some((plugin) => {
    const components = plugin.definition.slots?.[name] as unknown[] | undefined
    return Array.isArray(components) && components.length > 0
  })
}

/** Renders every active plugin's components for a slot, each inside its own error boundary. */
export function PluginSlot<K extends keyof PluginSlotPropsMap>({
  name,
  props
}: {
  name: K
  props: Omit<PluginSlotPropsMap[K], 'ctx'>
}): React.JSX.Element | null {
  usePluginVersion()
  const entries = activePlugins.flatMap((plugin) => {
    const components = (plugin.definition.slots?.[name] ?? []) as SlotComponentMap[K]
    return components.map((Component, index) => ({ plugin, Component, index }))
  })
  if (entries.length === 0) return null
  return (
    <>
      {entries.map(({ plugin, Component, index }) => (
        <PluginErrorBoundary
          key={`${plugin.manifest.id}:${name}:${index}`}
          pluginId={plugin.manifest.id}
          pluginName={plugin.manifest.name}
        >
          {(() => {
            const Comp = Component as unknown as ComponentType<Record<string, unknown>>
            const slotProps = { ...(props as Record<string, unknown>), ctx: plugin.ctx }
            return <Comp {...slotProps} />
          })()}
        </PluginErrorBoundary>
      ))}
    </>
  )
}
