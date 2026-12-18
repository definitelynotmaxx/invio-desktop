import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MoreHorizontal, Pencil, Plus, Search, ShieldCheck, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { Card } from '@/components/ui/card'
import { PageLoading } from '@/components/loading'
import { ErrorState } from '@/components/error-state'
import { EmptyState } from '@/components/empty-state'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { apiErrorMessage, deleteUser, fetchUsers } from '@/api'
import type { User } from '@/api/types'
import { useAuthStore, useCan } from '@/store/authStore'
import { useAsync, useDebouncedValue } from '@/lib/hooks'
import { formatDate } from '@/lib/format'
import { useTranslation } from '@/lib/i18n'

export function UsersPage(): React.JSX.Element {
  const navigate = useNavigate()
  const { t } = useTranslation()
  const can = useCan()
  const currentUser = useAuthStore((s) => s.user)
  const canRead = can('users', 'read')
  const canCreate = can('users', 'create')
  const canUpdate = can('users', 'update')
  const canDelete = can('users', 'delete')

  const { data: users, loading, error, reload } = useAsync<User[]>(
    () =>
      canRead
        ? fetchUsers().catch((err: unknown) => {
            throw new Error(apiErrorMessage(err))
          })
        : Promise.resolve([]),
    [canRead]
  )

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 250)
  const [deleteTarget, setDeleteTarget] = useState<User | null>(null)
  const [deleting, setDeleting] = useState(false)

  const filtered = useMemo(() => {
    if (!users) return []
    const q = debouncedSearch.trim().toLowerCase()
    if (!q) return users
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        (u.email ?? '').toLowerCase().includes(q) ||
        (u.displayName ?? '').toLowerCase().includes(q)
    )
  }, [users, debouncedSearch])

  const doDelete = async (): Promise<void> => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteUser(deleteTarget.id)
      toast.success(t.web.users.deleted)
      setDeleteTarget(null)
      reload()
    } catch (err) {
      toast.error(apiErrorMessage(err))
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  if (!canRead) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">{t.web.users.title}</h1>
          <p className="text-sm text-muted-foreground">{t.web.users.subtitle}</p>
        </div>
        <EmptyState title={t.web.users.noPermission} />
      </div>
    )
  }

  if (loading) return <PageLoading />
  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t.web.users.title}</h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} {t.web.users.title}
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => navigate('/users/new')}>
            <Plus className="h-4 w-4" />
            {t.web.users.addUser}
          </Button>
        )}
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.web.users.searchPlaceholder}
          className="pl-9"
        />
      </div>

      {filtered.length === 0 ? (
        <Card className="border">
          <EmptyState title={t.web.users.noUsers} />
        </Card>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.web.users.username}</TableHead>
                <TableHead>{t.web.users.displayName}</TableHead>
                <TableHead>{t.web.users.email}</TableHead>
                <TableHead>{t.web.users.role}</TableHead>
                <TableHead>{t.web.users.active}</TableHead>
                <TableHead>{t.web.users.twoFactor}</TableHead>
                <TableHead>{t.web.users.createdAt}</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((u) => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">
                    <Link to={`/users/${u.id}`} className="hover:underline">
                      {u.username}
                    </Link>
                  </TableCell>
                  <TableCell>{u.displayName || '—'}</TableCell>
                  <TableCell>{u.email || '—'}</TableCell>
                  <TableCell>
                    {u.isAdmin ? (
                      <Badge variant="secondary">
                        <ShieldCheck className="h-3 w-3" /> {t.web.users.admin}
                      </Badge>
                    ) : (
                      t.web.users.user
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant={u.isActive ? 'success' : 'secondary'}>
                      {u.isActive ? t.web.users.active : t.web.users.inactive}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {u.twoFactorEnabled ? (
                      <Badge variant="success">{t.web.users.active}</Badge>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </TableCell>
                  <TableCell>{formatDate(u.createdAt)}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuLabel>{u.username}</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        {canUpdate && (
                          <DropdownMenuItem onClick={() => navigate(`/users/${u.id}`)}>
                            <Pencil className="h-4 w-4" /> {t.web.users.edit}
                          </DropdownMenuItem>
                        )}
                        {canDelete && u.id !== currentUser?.id && (
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setDeleteTarget(u)}
                          >
                            <Trash2 className="h-4 w-4" /> {t.web.users.delete}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title={t.web.users.deleteConfirmTitle}
        description={t.web.users.deleteConfirmDesc}
        confirmLabel={t.common.delete}
        loading={deleting}
        onConfirm={doDelete}
      />
    </div>
  )
}
