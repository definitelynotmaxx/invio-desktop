import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { MoreHorizontal, Pencil, Plus, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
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
import { CustomerFormDialog } from '@/components/customer-form-dialog'
import { apiErrorMessage, deleteCustomer, fetchCustomers } from '@/api'
import type { Customer } from '@/api/types'
import { useCan } from '@/store/authStore'
import { useAsync, useDebouncedValue } from '@/lib/hooks'
import { formatDate } from '@/lib/format'
import { countryOptionLabel } from '@/lib/countries'
import { useTranslation } from '@/lib/i18n'
import { emitPluginEvent } from '@/plugins'

export function CustomersPage(): React.JSX.Element {
  const navigate = useNavigate()
  const { t, language } = useTranslation()
  const can = useCan()
  const canRead = can('customers', 'read')
  const canCreate = can('customers', 'create')
  const canUpdate = can('customers', 'update')
  const canDelete = can('customers', 'delete')

  const { data: customers, loading, error, reload } = useAsync<Customer[]>(
    () =>
      canRead
        ? fetchCustomers().catch((err: unknown) => {
            throw new Error(apiErrorMessage(err))
          })
        : Promise.resolve([]),
    [canRead]
  )

  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 250)
  const [createOpen, setCreateOpen] = useState(false)
  const [editTarget, setEditTarget] = useState<Customer | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null)
  const [deleting, setDeleting] = useState(false)

  const filtered = useMemo(() => {
    if (!customers) return []
    const q = debouncedSearch.trim().toLowerCase()
    if (!q) return customers
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.email ?? '').toLowerCase().includes(q) ||
        (c.contactName ?? '').toLowerCase().includes(q) ||
        (c.taxId ?? '').toLowerCase().includes(q)
    )
  }, [customers, debouncedSearch])

  const doDelete = async (): Promise<void> => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteCustomer(deleteTarget.id)
      toast.success(t.web.customersExtra.deleted)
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
          <h1 className="text-2xl font-semibold">{t.customers.title}</h1>
          <p className="text-sm text-muted-foreground">{t.customers.subtitle}</p>
        </div>
        <EmptyState title={t.web.customersExtra.noPermission} />
      </div>
    )
  }

  if (loading) return <PageLoading />
  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t.customers.title}</h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} {t.customers.title}
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            {t.customers.addCustomer}
          </Button>
        )}
      </div>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t.customers.searchPlaceholder}
          className="pl-9"
        />
      </div>

      {filtered.length === 0 ? (
        <Card className="border">
          <EmptyState title={t.customers.noCustomers} />
        </Card>
      ) : (
        <div className="rounded-lg border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t.customerForm.nameLabel}</TableHead>
                <TableHead>{t.customers.contactPerson}</TableHead>
                <TableHead>{t.customers.email}</TableHead>
                <TableHead>{t.web.customersExtra.country}</TableHead>
                <TableHead>{t.customerForm.vatIdLabel}</TableHead>
                <TableHead>{t.common.date}</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-medium">
                    <Link to={`/customers/${c.id}`} className="hover:underline">
                      {c.name}
                    </Link>
                  </TableCell>
                  <TableCell>{c.contactName || '—'}</TableCell>
                  <TableCell>{c.email || '—'}</TableCell>
                  <TableCell>
                    {c.countryCode ? countryOptionLabel(c.countryCode, language) : '—'}
                  </TableCell>
                  <TableCell>{c.taxId || '—'}</TableCell>
                  <TableCell>{formatDate(c.createdAt)}</TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-48">
                        <DropdownMenuLabel>{c.name}</DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => navigate(`/customers/${c.id}`)}>
                          {t.customers.viewDetails}
                        </DropdownMenuItem>
                        {canUpdate && (
                          <DropdownMenuItem onClick={() => setEditTarget(c)}>
                            <Pencil className="h-4 w-4" /> {t.common.edit}
                          </DropdownMenuItem>
                        )}
                        {canDelete && (
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() => setDeleteTarget(c)}
                          >
                            <Trash2 className="h-4 w-4" /> {t.common.delete}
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

      <CustomerFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSaved={(c) => {
          toast.success(t.customerForm.saveSuccess)
          emitPluginEvent('onCustomerCreated', { customer: c })
          navigate(`/customers/${c.id}`)
        }}
      />
      <CustomerFormDialog
        key={editTarget?.id ?? 'edit'}
        open={!!editTarget}
        onOpenChange={(v) => !v && setEditTarget(null)}
        customer={editTarget}
        onSaved={() => {
          toast.success(t.customerForm.saveSuccess)
          setEditTarget(null)
          reload()
        }}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title={t.customerDetail.deleteConfirmTitle}
        description={t.customerDetail.deleteConfirmDesc}
        confirmLabel={t.common.delete}
        loading={deleting}
        onConfirm={doDelete}
      />
    </div>
  )
}
