import { useEffect, useMemo, useState } from 'react'
import {
  Edit,
  Eye,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Search,
  Trash2
} from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PageLoading } from '@/components/loading'
import { ErrorState } from '@/components/error-state'
import { EmptyState } from '@/components/empty-state'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { MoneyInput } from '@/components/money-input'
import {
  apiErrorMessage,
  createProduct,
  createProductCategory,
  createProductUnit,
  createTaxDefinition,
  deleteProduct,
  deleteProductCategory,
  deleteProductUnit,
  deleteTaxDefinition,
  fetchProductCategories,
  fetchProductCategoryUsage,
  fetchProductUnitUsage,
  fetchProductUnits,
  fetchProductUsage,
  fetchProducts,
  fetchTaxDefinitions,
  reactivateProduct,
  updateProduct,
  updateProductCategory,
  updateProductUnit,
  updateTaxDefinition
} from '@/api'
import type {
  Product,
  ProductCategory,
  ProductOptionInput,
  ProductUnit,
  TaxDefinition
} from '@/api/types'
import { useDebouncedValue, useAsync } from '@/lib/hooks'
import { formatMoney } from '@/lib/format'
import { useCan } from '@/store/authStore'
import { useTranslation } from '@/lib/i18n'

type CatalogTab = 'products' | 'categories' | 'units' | 'tax'

function parseOptionalNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(',', '.')
  if (!trimmed) return null
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

function ProductDialog({
  open,
  onOpenChange,
  product,
  categories,
  units,
  taxDefs,
  onSaved
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: Product | null
  categories: ProductCategory[]
  units: ProductUnit[]
  taxDefs: TaxDefinition[]
  onSaved: () => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const NONE = '__none__'
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [unitPrice, setUnitPrice] = useState(0)
  const [sku, setSku] = useState('')
  const [unit, setUnit] = useState('')
  const [category, setCategory] = useState('')
  const [taxDefinitionId, setTaxDefinitionId] = useState('')
  const [hsCode, setHsCode] = useState('')
  const [countryOfOrigin, setCountryOfOrigin] = useState('')
  const [lengthMm, setLengthMm] = useState('')
  const [widthMm, setWidthMm] = useState('')
  const [heightMm, setHeightMm] = useState('')
  const [weightG, setWeightG] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    if (product) {
      setName(product.name)
      setDescription(product.description ?? '')
      setUnitPrice(product.unitPrice)
      setSku(product.sku ?? '')
      setUnit(product.unit ?? '')
      setCategory(product.category ?? '')
      setTaxDefinitionId(product.taxDefinitionId ?? '')
      setHsCode(product.hsCode ?? '')
      setCountryOfOrigin(product.countryOfOrigin ?? '')
      setLengthMm(product.lengthMm != null ? String(product.lengthMm) : '')
      setWidthMm(product.widthMm != null ? String(product.widthMm) : '')
      setHeightMm(product.heightMm != null ? String(product.heightMm) : '')
      setWeightG(product.weightG != null ? String(product.weightG) : '')
    } else {
      setName('')
      setDescription('')
      setUnitPrice(0)
      setSku('')
      setUnit('')
      setCategory('')
      setTaxDefinitionId('')
      setHsCode('')
      setCountryOfOrigin('')
      setLengthMm('')
      setWidthMm('')
      setHeightMm('')
      setWeightG('')
    }
  }, [open, product])

  const submit = async (): Promise<void> => {
    if (!name.trim()) {
      setError(t.web.products.nameRequired)
      return
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0) {
      setError(t.web.products.priceInvalid)
      return
    }
    setBusy(true)
    setError(null)
    const payload = {
      name: name.trim(),
      description: description.trim() || undefined,
      unitPrice,
      sku: sku.trim() || undefined,
      unit: unit.trim() || undefined,
      category: category.trim() || undefined,
      taxDefinitionId: taxDefinitionId || undefined,
      hsCode: hsCode.trim() || null,
      countryOfOrigin: countryOfOrigin.trim().toUpperCase() || null,
      lengthMm: parseOptionalNumber(lengthMm),
      widthMm: parseOptionalNumber(widthMm),
      heightMm: parseOptionalNumber(heightMm),
      weightG: parseOptionalNumber(weightG)
    }
    try {
      if (product) await updateProduct({ id: product.id, ...payload })
      else await createProduct(payload)
      toast.success(t.web.products.saved)
      onSaved()
      onOpenChange(false)
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const categoryValue = category || NONE
  const unitValue = unit || NONE
  const taxValue = taxDefinitionId || NONE
  const categoryMissing =
    category !== '' && !categories.some((c) => c.code === category)
  const unitMissing = unit !== '' && !units.some((u) => u.code === unit)

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {product ? t.web.products.editProduct : t.web.products.newProduct}
          </DialogTitle>
          <DialogDescription>{t.web.products.subtitle}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="product-name">
              {t.web.products.name} <span className="text-destructive">*</span>
            </Label>
            <Input id="product-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="product-description">{t.web.products.description}</Label>
            <Textarea
              id="product-description"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="product-price">
                {t.web.products.unitPrice} <span className="text-destructive">*</span>
              </Label>
              <MoneyInput id="product-price" value={unitPrice} onChange={setUnitPrice} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="product-sku">{t.web.products.sku}</Label>
              <Input id="product-sku" value={sku} onChange={(e) => setSku(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="product-unit">{t.web.products.unit}</Label>
              {units.length > 0 ? (
                <Select
                  value={unitValue}
                  onValueChange={(v) => setUnit(v === NONE ? '' : v)}
                >
                  <SelectTrigger id="product-unit">
                    <SelectValue placeholder={t.web.products.none} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>{t.web.products.none}</SelectItem>
                    {unitMissing && <SelectItem value={unit}>{unit}</SelectItem>}
                    {units.map((u) => (
                      <SelectItem key={u.id} value={u.code}>
                        {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input id="product-unit" value={unit} onChange={(e) => setUnit(e.target.value)} />
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="product-category">{t.web.products.category}</Label>
              {categories.length > 0 ? (
                <Select
                  value={categoryValue}
                  onValueChange={(v) => setCategory(v === NONE ? '' : v)}
                >
                  <SelectTrigger id="product-category">
                    <SelectValue placeholder={t.web.products.none} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>{t.web.products.none}</SelectItem>
                    {categoryMissing && <SelectItem value={category}>{category}</SelectItem>}
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.code}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input
                  id="product-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                />
              )}
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="product-tax">{t.web.products.taxDefinition}</Label>
            <Select
              value={taxValue}
              onValueChange={(v) => setTaxDefinitionId(v === NONE ? '' : v)}
            >
              <SelectTrigger id="product-tax">
                <SelectValue placeholder={t.web.products.noTax} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>{t.web.products.noTax}</SelectItem>
                {taxDefs.map((def) => (
                  <SelectItem key={def.id} value={def.id}>
                    {def.name ?? def.code ?? `${def.percent} %`} ({def.percent} %)
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="product-hs">{t.web.products.hsCode}</Label>
              <Input id="product-hs" value={hsCode} onChange={(e) => setHsCode(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="product-origin">{t.web.products.countryOfOrigin}</Label>
              <Input
                id="product-origin"
                value={countryOfOrigin}
                onChange={(e) => setCountryOfOrigin(e.target.value.toUpperCase())}
                maxLength={2}
                placeholder="DE"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="grid gap-2">
              <Label htmlFor="product-length">{t.web.products.lengthMm}</Label>
              <Input
                id="product-length"
                inputMode="decimal"
                value={lengthMm}
                onChange={(e) => setLengthMm(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="product-width">{t.web.products.widthMm}</Label>
              <Input
                id="product-width"
                inputMode="decimal"
                value={widthMm}
                onChange={(e) => setWidthMm(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="product-height">{t.web.products.heightMm}</Label>
              <Input
                id="product-height"
                inputMode="decimal"
                value={heightMm}
                onChange={(e) => setHeightMm(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="product-weight">{t.web.products.weightG}</Label>
              <Input
                id="product-weight"
                inputMode="decimal"
                value={weightG}
                onChange={(e) => setWeightG(e.target.value)}
              />
            </div>
          </div>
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
            {t.common.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function OptionDialog({
  open,
  onOpenChange,
  title,
  initial,
  onSubmit
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  initial: { code: string; name: string } | null
  onSubmit: (input: ProductOptionInput) => Promise<void>
}): React.JSX.Element {
  const { t } = useTranslation()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setCode(initial?.code ?? '')
    setName(initial?.name ?? '')
    setError(null)
  }, [open, initial])

  const submit = async (): Promise<void> => {
    if (!code.trim()) {
      setError(t.web.products.codeRequired)
      return
    }
    if (!name.trim()) {
      setError(t.web.products.nameRequired)
      return
    }
    setBusy(true)
    setError(null)
    try {
      await onSubmit({ code: code.trim(), name: name.trim() })
      onOpenChange(false)
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="option-code">{t.web.products.code}</Label>
            <Input id="option-code" value={code} onChange={(e) => setCode(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="option-name">{t.web.products.name}</Label>
            <Input id="option-name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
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
            {t.common.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function TaxDialog({
  open,
  onOpenChange,
  taxDef,
  onSaved
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  taxDef: TaxDefinition | null
  onSaved: () => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const [code, setCode] = useState('')
  const [name, setName] = useState('')
  const [percent, setPercent] = useState('')
  const [categoryCode, setCategoryCode] = useState('')
  const [countryCode, setCountryCode] = useState('')
  const [vendorSpecificId, setVendorSpecificId] = useState('')
  const [defaultIncluded, setDefaultIncluded] = useState(false)
  const [metadata, setMetadata] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setError(null)
    setCode(taxDef?.code ?? '')
    setName(taxDef?.name ?? '')
    setPercent(taxDef ? String(taxDef.percent) : '')
    setCategoryCode(taxDef?.categoryCode ?? '')
    setCountryCode(taxDef?.countryCode ?? '')
    setVendorSpecificId(taxDef?.vendorSpecificId ?? '')
    setDefaultIncluded(taxDef?.defaultIncluded ?? false)
    setMetadata(taxDef?.metadata ?? '')
  }, [open, taxDef])

  const submit = async (): Promise<void> => {
    const value = parseOptionalNumber(percent)
    if (value === null) {
      setError(t.web.products.percentInvalid)
      return
    }
    setBusy(true)
    setError(null)
    const payload = {
      code: code.trim() || undefined,
      name: name.trim() || undefined,
      percent: value,
      categoryCode: categoryCode.trim() || undefined,
      countryCode: countryCode.trim().toUpperCase() || undefined,
      vendorSpecificId: vendorSpecificId.trim() || undefined,
      defaultIncluded,
      metadata: metadata.trim() || undefined
    }
    try {
      if (taxDef) await updateTaxDefinition({ id: taxDef.id, ...payload })
      else await createTaxDefinition(payload)
      toast.success(t.web.products.saved)
      onSaved()
      onOpenChange(false)
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{taxDef ? t.web.products.editTax : t.web.products.addTax}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label htmlFor="tax-code">{t.web.products.taxCode}</Label>
              <Input id="tax-code" value={code} onChange={(e) => setCode(e.target.value)} />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="tax-name">{t.web.products.taxName}</Label>
              <Input id="tax-name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="grid gap-2">
              <Label htmlFor="tax-percent">
                {t.web.products.percent} <span className="text-destructive">*</span>
              </Label>
              <Input
                id="tax-percent"
                inputMode="decimal"
                value={percent}
                onChange={(e) => setPercent(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="tax-category">{t.web.products.categoryCode}</Label>
              <Input
                id="tax-category"
                value={categoryCode}
                onChange={(e) => setCategoryCode(e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="tax-country">{t.web.products.countryCode}</Label>
              <Input
                id="tax-country"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value.toUpperCase())}
                maxLength={2}
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="tax-vendor">{t.web.products.vendorId}</Label>
            <Input
              id="tax-vendor"
              value={vendorSpecificId}
              onChange={(e) => setVendorSpecificId(e.target.value)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={defaultIncluded}
              onCheckedChange={(v) => setDefaultIncluded(!!v)}
            />
            {t.web.products.defaultIncluded}
          </label>
          <div className="grid gap-2">
            <Label htmlFor="tax-metadata">{t.web.products.metadata}</Label>
            <Textarea
              id="tax-metadata"
              rows={2}
              value={metadata}
              onChange={(e) => setMetadata(e.target.value)}
            />
          </div>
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
            {t.common.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function ProductsPage(): React.JSX.Element {
  const { t } = useTranslation()
  const can = useCan()
  const [tab, setTab] = useState<CatalogTab>('products')
  const [includeInactive, setIncludeInactive] = useState(false)
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 250)

  const productsState = useAsync<Product[]>(
    () =>
      fetchProducts(includeInactive).catch((err: unknown) => {
        throw new Error(apiErrorMessage(err))
      }),
    [includeInactive]
  )
  const categoriesState = useAsync<ProductCategory[]>(
    () =>
      fetchProductCategories().catch((err: unknown) => {
        throw new Error(apiErrorMessage(err))
      }),
    []
  )
  const unitsState = useAsync<ProductUnit[]>(
    () =>
      fetchProductUnits().catch((err: unknown) => {
        throw new Error(apiErrorMessage(err))
      }),
    []
  )
  const taxDefsState = useAsync<TaxDefinition[]>(
    () =>
      fetchTaxDefinitions().catch((err: unknown) => {
        throw new Error(apiErrorMessage(err))
      }),
    []
  )

  const products = productsState.data ?? []
  const categories = categoriesState.data ?? []
  const units = unitsState.data ?? []
  const taxDefs = taxDefsState.data ?? []

  const canProductCreate = can('products', 'create')
  const canProductUpdate = can('products', 'update')
  const canProductDelete = can('products', 'delete')
  const canProductsRead = can('products', 'read')
  const canTaxRead = can('tax_definitions', 'read')
  const canTaxCreate = can('tax_definitions', 'create')
  const canTaxUpdate = can('tax_definitions', 'update')
  const canTaxDelete = can('tax_definitions', 'delete')

  const [productDialogOpen, setProductDialogOpen] = useState(false)
  const [editProduct, setEditProduct] = useState<Product | null>(null)
  const [optionDialog, setOptionDialog] = useState<{
    kind: 'category' | 'unit'
    target: ProductCategory | ProductUnit | null
  } | null>(null)
  const [taxDialogOpen, setTaxDialogOpen] = useState(false)
  const [editTax, setEditTax] = useState<TaxDefinition | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'product' | 'category' | 'unit' | 'tax'
    id: string
    label: string
  } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [usage, setUsage] = useState<{ title: string; lines: string[] } | null>(null)

  const filteredProducts = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.sku ?? '').toLowerCase().includes(q) ||
        (p.description ?? '').toLowerCase().includes(q) ||
        (p.category ?? '').toLowerCase().includes(q)
    )
  }, [products, debouncedSearch])

  const taxDefName = (id?: string): string => {
    if (!id) return '—'
    const def = taxDefs.find((d) => d.id === id)
    return def ? (def.name ?? def.code ?? `${def.percent} %`) : id
  }

  const showUsage = async (title: string, loader: () => Promise<string[]>): Promise<void> => {
    try {
      const lines = await loader()
      setUsage({ title, lines })
    } catch (err) {
      toast.error(apiErrorMessage(err))
    }
  }

  const checkProductUsage = (product: Product): void => {
    void showUsage(product.name, async () => {
      const result = await fetchProductUsage(product.id)
      return [`${t.web.products.usageInInvoices}: ${result.usedInInvoices ? t.common.yes : t.common.no}`]
    })
  }

  const checkCategoryUsage = (category: ProductCategory): void => {
    void showUsage(category.name, async () => {
      const result = await fetchProductCategoryUsage(category.id)
      return [
        `${t.web.products.usageCount}: ${result.count}`,
        result.used ? t.web.products.usedByProducts : t.web.products.notUsed
      ]
    })
  }

  const checkUnitUsage = (unit: ProductUnit): void => {
    void showUsage(unit.name, async () => {
      const result = await fetchProductUnitUsage(unit.id)
      return [
        `${t.web.products.usageCount}: ${result.count}`,
        result.used ? t.web.products.usedByProducts : t.web.products.notUsed
      ]
    })
  }

  const reactivate = async (product: Product): Promise<void> => {
    try {
      await reactivateProduct(product.id)
      toast.success(t.web.products.restored)
      productsState.reload()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    }
  }

  const confirmDelete = async (): Promise<void> => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      if (deleteTarget.kind === 'product') {
        await deleteProduct(deleteTarget.id)
        productsState.reload()
      } else if (deleteTarget.kind === 'category') {
        await deleteProductCategory(deleteTarget.id)
        categoriesState.reload()
      } else if (deleteTarget.kind === 'unit') {
        await deleteProductUnit(deleteTarget.id)
        unitsState.reload()
      } else {
        await deleteTaxDefinition(deleteTarget.id)
        taxDefsState.reload()
      }
      toast.success(t.web.products.deleted)
      setDeleteTarget(null)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setDeleting(false)
    }
  }

  const deleteDialogText = (): { title: string; description: string } => {
    if (!deleteTarget) return { title: '', description: '' }
    if (deleteTarget.kind === 'product') {
      return { title: t.web.products.deleteConfirmTitle, description: t.web.products.deleteConfirmDesc }
    }
    if (deleteTarget.kind === 'tax') {
      return { title: t.web.products.deleteTaxConfirmTitle, description: t.web.products.deleteTaxConfirmDesc }
    }
    if (deleteTarget.kind === 'category') {
      return {
        title: t.web.products.deleteCategoryConfirmTitle,
        description: t.web.products.deleteCategoryConfirmDesc
      }
    }
    return { title: t.web.products.deleteUnitConfirmTitle, description: t.web.products.deleteUnitConfirmDesc }
  }

  if (!canProductsRead && !canTaxRead) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-semibold">{t.web.products.title}</h1>
        <Card className="border">
          <EmptyState title={t.web.products.noPermission} />
        </Card>
      </div>
    )
  }

  const renderProductsTab = (): React.JSX.Element => {
    if (!canProductsRead) {
      return (
        <Card className="border">
          <EmptyState title={t.web.products.noPermission} />
        </Card>
      )
    }
    if (productsState.loading) return <PageLoading />
    if (productsState.error) {
      return <ErrorState message={productsState.error} onRetry={productsState.reload} />
    }
    return (
      <div className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative max-w-sm flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t.web.products.searchPlaceholder}
                className="pl-9"
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={includeInactive}
                onCheckedChange={(v) => setIncludeInactive(!!v)}
              />
              {t.web.products.includeInactive}
            </label>
          </div>
          {canProductCreate && (
            <Button
              onClick={() => {
                setEditProduct(null)
                setProductDialogOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              {t.web.products.addProduct}
            </Button>
          )}
        </div>

        {filteredProducts.length === 0 ? (
          <Card className="border">
            <EmptyState
              title={products.length === 0 ? t.web.products.noProducts : t.web.products.noResults}
            />
          </Card>
        ) : (
          <div className="rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.web.products.name}</TableHead>
                  <TableHead>{t.web.products.sku}</TableHead>
                  <TableHead>{t.web.products.category}</TableHead>
                  <TableHead className="text-right">{t.web.products.unitPrice}</TableHead>
                  <TableHead>{t.web.products.unit}</TableHead>
                  <TableHead>{t.web.products.taxDefinition}</TableHead>
                  <TableHead>{t.web.list.status}</TableHead>
                  <TableHead className="text-right">{t.common.actions}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      <p className="font-medium">{product.name}</p>
                      {product.description && (
                        <p className="max-w-[220px] truncate text-xs text-muted-foreground">
                          {product.description}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>{product.sku || '—'}</TableCell>
                    <TableCell>
                      {product.category
                        ? categories.find((c) => c.code === product.category)?.name ?? product.category
                        : '—'}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatMoney(product.unitPrice)}
                    </TableCell>
                    <TableCell>
                      {product.unit
                        ? units.find((u) => u.code === product.unit)?.name ?? product.unit
                        : '—'}
                    </TableCell>
                    <TableCell>{taxDefName(product.taxDefinitionId)}</TableCell>
                    <TableCell>
                      <Badge variant={product.isActive ? 'success' : 'secondary'}>
                        {product.isActive ? t.web.products.active : t.web.products.inactive}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          title={t.web.products.usage}
                          onClick={() => checkProductUsage(product)}
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {canProductUpdate && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title={t.common.edit}
                            onClick={() => {
                              setEditProduct(product)
                              setProductDialogOpen(true)
                            }}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        )}
                        {!product.isActive && canProductUpdate && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title={t.web.products.reactivate}
                            onClick={() => void reactivate(product)}
                          >
                            <RefreshCw className="h-4 w-4" />
                          </Button>
                        )}
                        {canProductDelete && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            title={t.web.products.deleteProduct}
                            onClick={() =>
                              setDeleteTarget({
                                kind: 'product',
                                id: product.id,
                                label: product.name
                              })
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    )
  }

  const renderOptionsTab = (kind: 'category' | 'unit'): React.JSX.Element => {
    if (!canProductsRead) {
      return (
        <Card className="border">
          <EmptyState title={t.web.products.noPermission} />
        </Card>
      )
    }
    const state = kind === 'category' ? categoriesState : unitsState
    const items: Array<ProductCategory | ProductUnit> = kind === 'category' ? categories : units
    if (state.loading) return <PageLoading />
    if (state.error) return <ErrorState message={state.error} onRetry={state.reload} />
    const createAllowed = canProductCreate
    const updateAllowed = canProductUpdate
    const deleteAllowed = canProductDelete
    return (
      <div className="space-y-4">
        <div className="flex justify-end">
          {createAllowed && (
            <Button onClick={() => setOptionDialog({ kind, target: null })}>
              <Plus className="h-4 w-4" />
              {kind === 'category' ? t.web.products.addCategory : t.web.products.addUnit}
            </Button>
          )}
        </div>
        {items.length === 0 ? (
          <Card className="border">
            <EmptyState
              title={kind === 'category' ? t.web.products.noCategories : t.web.products.noUnits}
            />
          </Card>
        ) : (
          <div className="rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.web.products.code}</TableHead>
                  <TableHead>{t.web.products.name}</TableHead>
                  <TableHead>{t.web.products.sortOrder}</TableHead>
                  <TableHead className="text-right">{t.common.actions}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-xs">{item.code}</TableCell>
                    <TableCell className="font-medium">
                      {item.name}
                      {item.isBuiltin && (
                        <Badge variant="secondary" className="ml-2">
                          {t.web.products.builtin}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>{item.sortOrder}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          title={t.web.products.usage}
                          onClick={() =>
                            kind === 'category'
                              ? checkCategoryUsage(item as ProductCategory)
                              : checkUnitUsage(item as ProductUnit)
                          }
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        {updateAllowed && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title={t.common.edit}
                            onClick={() => setOptionDialog({ kind, target: item })}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        )}
                        {deleteAllowed && !item.isBuiltin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            title={t.common.delete}
                            onClick={() =>
                              setDeleteTarget({ kind, id: item.id, label: item.name })
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    )
  }

  const renderTaxTab = (): React.JSX.Element => {
    if (!canTaxRead) {
      return (
        <Card className="border">
          <EmptyState title={t.web.products.noPermission} />
        </Card>
      )
    }
    if (taxDefsState.loading) return <PageLoading />
    if (taxDefsState.error) {
      return <ErrorState message={taxDefsState.error} onRetry={taxDefsState.reload} />
    }
    return (
      <div className="space-y-4">
        <div className="flex justify-end">
          {canTaxCreate && (
            <Button
              onClick={() => {
                setEditTax(null)
                setTaxDialogOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              {t.web.products.addTax}
            </Button>
          )}
        </div>
        {taxDefs.length === 0 ? (
          <Card className="border">
            <EmptyState title={t.web.products.noTaxDefs} />
          </Card>
        ) : (
          <div className="rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.web.products.taxName}</TableHead>
                  <TableHead>{t.web.products.taxCode}</TableHead>
                  <TableHead className="text-right">{t.web.products.percent}</TableHead>
                  <TableHead>{t.web.products.categoryCode}</TableHead>
                  <TableHead>{t.web.products.countryCode}</TableHead>
                  <TableHead>{t.web.products.defaultIncluded}</TableHead>
                  <TableHead className="text-right">{t.common.actions}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {taxDefs.map((def) => (
                  <TableRow key={def.id}>
                    <TableCell className="font-medium">{def.name || '—'}</TableCell>
                    <TableCell>{def.code || '—'}</TableCell>
                    <TableCell className="text-right">{def.percent} %</TableCell>
                    <TableCell>{def.categoryCode || '—'}</TableCell>
                    <TableCell>{def.countryCode || '—'}</TableCell>
                    <TableCell>
                      {def.defaultIncluded ? (
                        <Badge variant="info">{t.common.yes}</Badge>
                      ) : (
                        <span className="text-muted-foreground">{t.common.no}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {canTaxUpdate && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title={t.common.edit}
                            onClick={() => {
                              setEditTax(def)
                              setTaxDialogOpen(true)
                            }}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                        )}
                        {canTaxDelete && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive"
                            title={t.common.delete}
                            onClick={() =>
                              setDeleteTarget({
                                kind: 'tax',
                                id: def.id,
                                label: def.name ?? def.code ?? ''
                              })
                            }
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </div>
    )
  }

  const dialogText = deleteDialogText()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <Package className="h-6 w-6" />
          {t.web.products.title}
        </h1>
        <p className="text-sm text-muted-foreground">{t.web.products.subtitle}</p>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as CatalogTab)}>
        <TabsList>
          <TabsTrigger value="products">{t.web.products.tabProducts}</TabsTrigger>
          <TabsTrigger value="categories">{t.web.products.tabCategories}</TabsTrigger>
          <TabsTrigger value="units">{t.web.products.tabUnits}</TabsTrigger>
          <TabsTrigger value="tax">{t.web.products.tabTaxDefinitions}</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === 'products' && renderProductsTab()}
      {tab === 'categories' && renderOptionsTab('category')}
      {tab === 'units' && renderOptionsTab('unit')}
      {tab === 'tax' && renderTaxTab()}

      <ProductDialog
        open={productDialogOpen}
        onOpenChange={setProductDialogOpen}
        product={editProduct}
        categories={categories}
        units={units}
        taxDefs={taxDefs}
        onSaved={productsState.reload}
      />

      <OptionDialog
        key={`${optionDialog?.kind ?? 'none'}:${optionDialog?.target?.id ?? 'new'}:${optionDialog ? 'open' : 'closed'}`}
        open={optionDialog !== null}
        onOpenChange={(v) => !v && setOptionDialog(null)}
        title={
          optionDialog?.kind === 'category'
            ? optionDialog.target
              ? t.web.products.editCategory
              : t.web.products.addCategory
            : optionDialog?.target
              ? t.web.products.editUnit
              : t.web.products.addUnit
        }
        initial={
          optionDialog?.target
            ? { code: optionDialog.target.code, name: optionDialog.target.name }
            : null
        }
        onSubmit={async (input) => {
          if (!optionDialog) return
          if (optionDialog.kind === 'category') {
            if (optionDialog.target) {
              await updateProductCategory(optionDialog.target.id, input)
            } else {
              await createProductCategory(input)
            }
            categoriesState.reload()
          } else {
            if (optionDialog.target) {
              await updateProductUnit(optionDialog.target.id, input)
            } else {
              await createProductUnit(input)
            }
            unitsState.reload()
          }
          toast.success(t.web.products.saved)
        }}
      />

      <TaxDialog
        open={taxDialogOpen}
        onOpenChange={setTaxDialogOpen}
        taxDef={editTax}
        onSaved={taxDefsState.reload}
      />

      <Dialog open={usage !== null} onOpenChange={(v) => !v && setUsage(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{usage?.title}</DialogTitle>
            <DialogDescription>{t.web.products.usage}</DialogDescription>
          </DialogHeader>
          <div className="space-y-1 text-sm">
            {usage?.lines.map((line) => <p key={line}>{line}</p>)}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUsage(null)}>
              {t.common.close}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title={dialogText.title}
        description={dialogText.description}
        confirmLabel={t.common.delete}
        loading={deleting}
        onConfirm={confirmDelete}
      />
    </div>
  )
}
