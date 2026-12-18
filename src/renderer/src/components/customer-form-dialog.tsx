import { useEffect, useMemo, useState } from 'react'
import { Loader2 } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { createCustomer, updateCustomer, apiErrorMessage } from '@/api'
import type { Customer, CreateCustomerRequest } from '@/api/types'
import { countryOptions } from '@/lib/countries'
import { useTranslation } from '@/lib/i18n'

const EMPTY_FORM: CreateCustomerRequest = {
  name: '',
  contactName: '',
  email: '',
  phone: '',
  address: '',
  city: '',
  postalCode: '',
  region: '',
  countryCode: '',
  taxId: ''
}

const NO_COUNTRY = '__none__'

export function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
  onSaved
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  customer?: Customer | null
  onSaved: (customer: Customer) => void
}): React.JSX.Element {
  const { t, language } = useTranslation()
  const [form, setForm] = useState<CreateCustomerRequest>(EMPTY_FORM)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const countries = useMemo(() => countryOptions(language), [language])

  useEffect(() => {
    if (open) {
      setForm(
        customer
          ? {
              name: customer.name ?? '',
              contactName: customer.contactName ?? '',
              email: customer.email ?? '',
              phone: customer.phone ?? '',
              address: customer.address ?? '',
              city: customer.city ?? '',
              postalCode: customer.postalCode ?? '',
              region: customer.region ?? '',
              countryCode: customer.countryCode ?? '',
              taxId: customer.taxId ?? ''
            }
          : EMPTY_FORM
      )
      setError(null)
    }
  }, [open, customer])

  const set = <K extends keyof CreateCustomerRequest>(
    key: K,
    value: CreateCustomerRequest[K]
  ): void => setForm((f) => ({ ...f, [key]: value }))

  const postalCityPreview = [form.postalCode, form.city].filter((v) => v && v.trim()).join(' ')

  const submit = async (): Promise<void> => {
    const name = form.name.trim()
    if (!name) {
      setError(t.web.customersExtra.nameRequired)
      return
    }
    setBusy(true)
    setError(null)
    try {
      const payload: CreateCustomerRequest = {
        ...form,
        name,
        region: form.region?.trim() || undefined,
        countryCode: form.countryCode?.trim().toUpperCase() || undefined
      }
      const saved = customer
        ? await updateCustomer({ id: customer.id, ...payload })
        : await createCustomer(payload)
      onSaved(saved)
      onOpenChange(false)
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {customer ? t.customerForm.editTitle : t.customerForm.createTitle}
          </DialogTitle>
          <DialogDescription>{t.customers.subtitle}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="customer-name">
              {t.customerForm.nameLabel} <span className="text-destructive">*</span>
            </Label>
            <Input
              id="customer-name"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              placeholder="e.g. Acme Corp"
              autoFocus
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="customer-contact">{t.customerForm.contactNameLabel}</Label>
              <Input
                id="customer-contact"
                value={form.contactName ?? ''}
                onChange={(e) => set('contactName', e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="customer-email">{t.customerForm.emailLabel}</Label>
              <Input
                id="customer-email"
                type="email"
                value={form.email ?? ''}
                onChange={(e) => set('email', e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="customer-phone">{t.customerForm.phoneLabel}</Label>
              <Input
                id="customer-phone"
                value={form.phone ?? ''}
                onChange={(e) => set('phone', e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="customer-taxid">{t.customerForm.vatIdLabel}</Label>
              <Input
                id="customer-taxid"
                value={form.taxId ?? ''}
                onChange={(e) => set('taxId', e.target.value)}
                placeholder="e.g. US12345678"
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="customer-address">{t.customerForm.addressLabel}</Label>
            <Input
              id="customer-address"
              value={form.address ?? ''}
              onChange={(e) => set('address', e.target.value)}
            />
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="customer-postal">{t.customerForm.zipLabel}</Label>
              <Input
                id="customer-postal"
                value={form.postalCode ?? ''}
                onChange={(e) => set('postalCode', e.target.value)}
              />
            </div>
            <div className="col-span-2 grid gap-2">
              <Label htmlFor="customer-city">{t.customerForm.cityLabel}</Label>
              <Input
                id="customer-city"
                value={form.city ?? ''}
                onChange={(e) => set('city', e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-2">
              <Label htmlFor="customer-region">{t.web.customersExtra.region}</Label>
              <Input
                id="customer-region"
                value={form.region ?? ''}
                onChange={(e) => set('region', e.target.value)}
                placeholder={t.web.customersExtra.regionPlaceholder}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="customer-country">{t.web.customersExtra.country}</Label>
              <Select
                value={form.countryCode ? form.countryCode.toUpperCase() : NO_COUNTRY}
                onValueChange={(v) => set('countryCode', v === NO_COUNTRY ? '' : v)}
              >
                <SelectTrigger id="customer-country">
                  <SelectValue placeholder={t.web.customersExtra.countryPlaceholder} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_COUNTRY}>{t.web.products.none}</SelectItem>
                  {countries.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          {postalCityPreview && (
            <p className="text-xs text-muted-foreground">
              {t.web.customersExtra.postalCityPreview}: {postalCityPreview}
            </p>
          )}
        </div>

        {error && (
          <p className="rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
            {error}
          </p>
        )}

        <DialogFooter>
          <Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
            {t.common.cancel}
          </Button>
          <Button onClick={submit} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {customer ? t.common.save : t.customers.addCustomer}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
