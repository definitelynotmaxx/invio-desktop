import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Loader2, Save, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageLoading } from '@/components/loading'
import { ErrorState } from '@/components/error-state'
import { EmptyState } from '@/components/empty-state'
import { apiErrorMessage, createUser, fetchPermissionsSchema, fetchUser, updateUser } from '@/api'
import type { Action, Permission, Resource, UserWithPermissions } from '@/api/types'
import { useAuthStore, useCan } from '@/store/authStore'
import { refreshCurrentUser } from '@/store/session'
import { useAsync } from '@/lib/hooks'
import { useTranslation } from '@/lib/i18n'

function formatResource(resource: string): string {
  return resource.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

function formatAction(action: string): string {
  return action.charAt(0).toUpperCase() + action.slice(1)
}

function permissionKey(resource: string, action: string): string {
  return `${resource}:${action}`
}

export function UserFormPage(): React.JSX.Element {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const { t } = useTranslation()
  const can = useCan()
  const currentUser = useAuthStore((s) => s.user)
  const canCreate = can('users', 'create')
  const canUpdate = can('users', 'update')

  const schemaState = useAsync(
    () =>
      fetchPermissionsSchema().catch((err: unknown) => {
        throw new Error(apiErrorMessage(err))
      }),
    []
  )

  const userState = useAsync<UserWithPermissions | null>(
    () =>
      isEdit
        ? fetchUser(id!).catch((err: unknown) => {
            throw new Error(apiErrorMessage(err))
          })
        : Promise.resolve(null),
    [id, isEdit]
  )

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [isAdmin, setIsAdmin] = useState(false)
  const [isActive, setIsActive] = useState(true)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [initialized, setInitialized] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const user = userState.data
    if (isEdit && !user) return
    setUsername(user?.username ?? '')
    setDisplayName(user?.displayName ?? '')
    setEmail(user?.email ?? '')
    setIsAdmin(user?.isAdmin ?? false)
    setIsActive(user?.isActive ?? true)
    setSelected(new Set((user?.permissions ?? []).map((p) => permissionKey(p.resource, p.action))))
    setPassword('')
    setInitialized(true)
  }, [userState.data, isEdit])

  const resourceActions = useMemo<Record<string, Action[]>>(() => {
    if (schemaState.data?.resourceActions) {
      return schemaState.data.resourceActions as unknown as Record<string, Action[]>
    }
    if (currentUser?.availableResources) {
      return currentUser.availableResources as unknown as Record<string, Action[]>
    }
    return {}
  }, [schemaState.data, currentUser])

  const allActions = useMemo(
    () => Array.from(new Set(Object.values(resourceActions).flat())) as string[],
    [resourceActions]
  )

  const permissionBlocked = isEdit ? !canUpdate : !canCreate

  const toggle = (resource: string, action: string): void => {
    setSelected((prev) => {
      const next = new Set(prev)
      const key = permissionKey(resource, action)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  const selectAll = (): void => {
    const next = new Set<string>()
    for (const [resource, actions] of Object.entries(resourceActions)) {
      for (const action of actions) next.add(permissionKey(resource, action))
    }
    setSelected(next)
  }

  const clearAll = (): void => setSelected(new Set())

  const selfDemote = isEdit && currentUser?.id === id && isAdmin === false

  const submit = async (): Promise<void> => {
    const name = username.trim()
    if (!name) {
      toast.error(t.web.users.requiredUsername)
      return
    }
    if (!isEdit && password.trim().length < 8) {
      toast.error(t.web.users.requiredPassword)
      return
    }
    if (isEdit && password.trim() !== '' && password.trim().length < 8) {
      toast.error(t.web.users.requiredPassword)
      return
    }
    if (selfDemote) {
      toast.error(t.web.users.selfDemoteHint)
      return
    }

    const permissions: Permission[] = isAdmin
      ? []
      : [...selected].map((key) => {
          const [resource, action] = key.split(':')
          return { resource: resource as Resource, action: action as Action }
        })

    setSaving(true)
    try {
      if (isEdit) {
        await updateUser({
          id: id!,
          username: name,
          displayName: displayName.trim() || undefined,
          email: email.trim() || undefined,
          isAdmin,
          isActive,
          ...(password.trim() ? { password: password.trim() } : {}),
          ...(isAdmin ? {} : { permissions })
        })
        toast.success(t.web.users.saved)
        if (currentUser?.id === id) await refreshCurrentUser()
      } else {
        await createUser({
          username: name,
          password: password.trim(),
          displayName: displayName.trim() || undefined,
          email: email.trim() || undefined,
          isAdmin,
          isActive,
          ...(isAdmin ? {} : { permissions })
        })
        toast.success(t.web.users.created)
      }
      navigate('/users')
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  if (permissionBlocked) {
    return (
      <div className="space-y-6">
        <Button variant="ghost" size="sm" className="gap-2" onClick={() => navigate('/users')}>
          <ArrowLeft className="h-4 w-4" /> {t.web.users.back}
        </Button>
        <EmptyState title={t.web.users.noPermission} />
      </div>
    )
  }

  if (userState.loading || schemaState.loading) return <PageLoading />
  if (userState.error) return <ErrorState message={userState.error} onRetry={userState.reload} />
  if (isEdit && !userState.data) return <ErrorState message={t.web.users.notFound} />

  const hasSchema = Object.keys(resourceActions).length > 0

  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" className="gap-2" onClick={() => navigate('/users')}>
        <ArrowLeft className="h-4 w-4" /> {t.web.users.back}
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">
            {isEdit ? t.web.users.editTitle : t.web.users.newTitle}
          </h1>
          <p className="text-sm text-muted-foreground">{t.web.users.formSubtitle}</p>
        </div>
        <Button onClick={() => void submit()} disabled={saving || !initialized}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          {isEdit ? t.web.users.save : t.web.users.create}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.web.users.usernameLabel}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="user-username">
                {t.web.users.usernameLabel} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="user-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="off"
                disabled={!initialized}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="user-password">
                {isEdit ? t.web.users.passwordLabel : t.web.users.passwordLabel}{' '}
                {!isEdit && <span className="text-destructive">*</span>}
              </Label>
              <Input
                id="user-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isEdit ? t.web.users.passwordKeepHint : t.web.users.passwordHint}
                autoComplete="new-password"
                disabled={!initialized}
              />
              <p className="text-xs text-muted-foreground">
                {isEdit ? t.web.users.passwordKeepHint : t.web.users.passwordHint}
              </p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="user-display">{t.web.users.displayNameLabel}</Label>
              <Input
                id="user-display"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                disabled={!initialized}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="user-email">{t.web.users.emailLabel}</Label>
              <Input
                id="user-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={!initialized}
              />
            </div>
          </div>
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={isAdmin}
                onCheckedChange={(v) => setIsAdmin(v === true)}
                disabled={!initialized}
              />
              {t.web.users.adminLabel}
            </label>
            <p className="text-xs text-muted-foreground">{t.web.users.adminHint}</p>
          </div>
          <div className="space-y-2">
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={isActive}
                onCheckedChange={(v) => setIsActive(v === true)}
                disabled={!initialized}
              />
              {t.web.users.activeLabel}
            </label>
          </div>
          {selfDemote && (
            <p className="text-xs text-amber-600 dark:text-amber-400">
              {t.web.users.selfDemoteHint}
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4" /> {t.web.users.permissions}
          </CardTitle>
          {hasSchema && !isAdmin && (
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={selectAll} disabled={!initialized}>
                {t.web.users.selectAll}
              </Button>
              <Button variant="outline" size="sm" onClick={clearAll} disabled={!initialized}>
                {t.web.users.clearAll}
              </Button>
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {isAdmin ? (
            <p className="text-sm text-muted-foreground">{t.web.users.adminAll}</p>
          ) : !hasSchema ? (
            <p className="text-sm text-muted-foreground">
              {schemaState.error ? t.web.users.noSchema : t.web.users.permissionsLoading}
            </p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">{t.web.users.permissionsHint}</p>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-muted/50">
                      <th className="px-3 py-2 text-left font-medium">{t.web.users.resource}</th>
                      {allActions.map((action) => (
                        <th key={action} className="px-3 py-2 text-center font-medium">
                          {formatAction(action)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {Object.entries(resourceActions).map(([resource, actions]) => (
                      <tr key={resource} className="border-t">
                        <td className="px-3 py-2 font-medium">{formatResource(resource)}</td>
                        {allActions.map((action) => {
                          const available = actions.includes(action as Action)
                          const key = permissionKey(resource, action)
                          return (
                            <td key={action} className="px-3 py-2 text-center">
                              {available ? (
                                <Checkbox
                                  checked={selected.has(key)}
                                  onCheckedChange={() => toggle(resource, action)}
                                  disabled={!initialized}
                                />
                              ) : (
                                <span className="text-muted-foreground/40">—</span>
                              )}
                            </td>
                          )
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
