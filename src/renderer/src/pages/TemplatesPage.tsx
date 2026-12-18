import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import {
  Eye,
  FileCode2,
  FileUp,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  Upload
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { PageLoading } from '@/components/loading'
import { ErrorState } from '@/components/error-state'
import { EmptyState } from '@/components/empty-state'
import { ConfirmDialog } from '@/components/confirm-dialog'
import {
  apiErrorMessage,
  createTemplate,
  deleteTemplate,
  fetchTemplates,
  installTemplateFromManifest,
  patchSettings,
  previewTemplate,
  updateTemplateFromManifest,
  uploadTemplateZip
} from '@/api'
import type { Template } from '@/api/types'
import { useCan } from '@/store/authStore'
import { useAsync } from '@/lib/hooks'
import { base64ToArrayBuffer, base64ToText } from '@/lib/download'
import { useTranslation } from '@/lib/i18n'

const MAX_TEMPLATE_ZIP_BYTES = 5 * 1024 * 1024

function sourceLabel(
  type: Template['templateType'],
  t: ReturnType<typeof useTranslation>['t']
): string {
  if (type === 'builtin') return t.web.templates.sourceBuiltin
  if (type === 'remote') return t.web.templates.sourceRemote
  return t.web.templates.sourceLocal
}

function sourceVariant(
  type: Template['templateType']
): 'secondary' | 'info' | 'outline' {
  if (type === 'builtin') return 'outline'
  if (type === 'remote') return 'info'
  return 'secondary'
}

function CreateTemplateDialog({
  open,
  onOpenChange,
  onCreated
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: () => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [html, setHtml] = useState('')
  const [isDefault, setIsDefault] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setName('')
      setHtml('')
      setIsDefault(false)
      setError(null)
    }
  }, [open])

  const submit = async (): Promise<void> => {
    if (!name.trim()) {
      setError(t.web.products.nameRequired)
      return
    }
    if (!html.trim()) {
      setError(t.web.templates.htmlRequired ?? t.web.templates.templateHtml)
      return
    }
    setBusy(true)
    setError(null)
    try {
      await createTemplate({ name: name.trim(), html, isDefault })
      toast.success(t.web.templates.saved)
      onCreated()
      onOpenChange(false)
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t.web.templates.createTitle}</DialogTitle>
          <DialogDescription>{t.web.templates.createDesc}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid gap-2">
            <Label htmlFor="template-name">{t.web.templates.templateName}</Label>
            <Input
              id="template-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.web.templates.namePlaceholder}
              autoFocus
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="template-html">{t.web.templates.templateHtml}</Label>
            <Textarea
              id="template-html"
              value={html}
              onChange={(e) => setHtml(e.target.value)}
              placeholder={t.web.templates.htmlPlaceholder}
              rows={12}
              className="font-mono text-xs"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={isDefault}
              onCheckedChange={(v) => setIsDefault(v === true)}
            />
            {t.web.templates.defaultBadge}
          </label>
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
            {t.web.templates.create}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function InstallFromUrlDialog({
  open,
  onOpenChange,
  onInstalled
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onInstalled: () => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setUrl('')
      setError(null)
    }
  }, [open])

  const submit = async (): Promise<void> => {
    const trimmed = url.trim()
    if (!trimmed) {
      setError(t.web.templates.urlRequired)
      return
    }
    setBusy(true)
    setError(null)
    try {
      await installTemplateFromManifest(trimmed)
      toast.success(t.web.templates.saved)
      onInstalled()
      onOpenChange(false)
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(v) => !busy && onOpenChange(v)}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{t.web.templates.installFromUrl}</DialogTitle>
          <DialogDescription>{t.web.templates.subtitle}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-2 py-2">
          <Label htmlFor="template-manifest-url">URL</Label>
          <Input
            id="template-manifest-url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder={t.web.templates.urlPlaceholder}
            autoFocus
            inputMode="url"
          />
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
            {t.web.templates.installFromUrl}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PreviewDialog({
  template,
  onOpenChange
}: {
  template: Template | null
  onOpenChange: (open: boolean) => void
}): React.JSX.Element {
  const { t } = useTranslation()
  const [html, setHtml] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!template) return
    let cancelled = false
    setHtml(null)
    setError(null)
    setLoading(true)
    previewTemplate(template.id)
      .then((result) => {
        if (!cancelled) setHtml(result)
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(apiErrorMessage(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [template])

  return (
    <Dialog open={!!template} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>
            {t.web.templates.previewTitle}
            {template ? ` – ${template.name}` : ''}
          </DialogTitle>
        </DialogHeader>
        <div className="min-h-[400px] overflow-hidden rounded-md border bg-white">
          {loading && (
            <div className="flex h-[400px] items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              {t.web.templates.previewLoading}
            </div>
          )}
          {!loading && error && (
            <div className="flex h-[400px] items-center justify-center p-6 text-sm text-destructive">
              {error}
            </div>
          )}
          {!loading && !error && html !== null && (
            <iframe
              title={template?.name ?? 'preview'}
              srcDoc={html}
              sandbox=""
              className="h-[70vh] w-full"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export function TemplatesPage(): React.JSX.Element {
  const { t } = useTranslation()
  const can = useCan()
  const canRead = can('templates', 'read')
  const canCreate = can('templates', 'create')
  const canUpdate = can('templates', 'update')
  const canDelete = can('templates', 'delete')
  const canInstall = can('templates', 'install')

  const { data: templates, loading, error, reload } = useAsync<Template[]>(
    () =>
      canRead
        ? fetchTemplates().catch((err: unknown) => {
            throw new Error(apiErrorMessage(err))
          })
        : Promise.resolve([]),
    [canRead]
  )

  const [createOpen, setCreateOpen] = useState(false)
  const [urlOpen, setUrlOpen] = useState(false)
  const [preview, setPreview] = useState<Template | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Template | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  if (!canRead) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold">{t.web.templates.title}</h1>
          <p className="text-sm text-muted-foreground">{t.web.templates.subtitle}</p>
        </div>
        <EmptyState title={t.web.templates.noPermission} />
      </div>
    )
  }

  const uploadZip = async (): Promise<void> => {
    try {
      const picked = await window.api.dialog.openFile({
        filters: [{ name: 'ZIP', extensions: ['zip'] }],
        maxSizeBytes: MAX_TEMPLATE_ZIP_BYTES
      })
      if (picked.canceled || !picked.base64 || !picked.name) return
      const buffer = base64ToArrayBuffer(picked.base64)
      if (buffer.byteLength > MAX_TEMPLATE_ZIP_BYTES) {
        toast.error(t.web.templates.uploadHint)
        return
      }
      const file = new File([buffer], picked.name, { type: 'application/zip' })
      setBusyId('upload')
      await uploadTemplateZip(file)
      toast.success(t.web.templates.saved)
      reload()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const loadLocalFile = async (): Promise<void> => {
    try {
      const picked = await window.api.dialog.openFile({
        filters: [{ name: 'HTML', extensions: ['html', 'htm'] }],
        maxSizeBytes: MAX_TEMPLATE_ZIP_BYTES
      })
      if (picked.canceled || !picked.base64 || !picked.name) return
      const html = base64ToText(picked.base64)
      const name = picked.name.replace(/\.html?$/i, '') || picked.name
      setBusyId('load-file')
      await createTemplate({ name, html })
      toast.success(t.web.templates.saved)
      reload()
    } catch (err) {
      const message = apiErrorMessage(err)
      toast.error(message || t.web.templates.loadFileError)
    } finally {
      setBusyId(null)
    }
  }

  const setDefault = async (template: Template): Promise<void> => {
    setBusyId(template.id)
    try {
      await patchSettings({ templateId: template.id })
      toast.success(t.web.templates.saved)
      reload()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const updateFromManifest = async (template: Template): Promise<void> => {
    setBusyId(template.id)
    try {
      await updateTemplateFromManifest(template.id)
      toast.success(t.web.templates.updateSuccess)
      reload()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const doDelete = async (): Promise<void> => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await deleteTemplate(deleteTarget.id)
      toast.success(t.web.templates.deleted)
      setDeleteTarget(null)
      reload()
    } catch (err) {
      toast.error(apiErrorMessage(err))
      setDeleteTarget(null)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t.web.templates.title}</h1>
          <p className="text-sm text-muted-foreground">{t.web.templates.subtitle}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canCreate && (
            <>
              <Button onClick={() => setCreateOpen(true)}>
                <Plus className="h-4 w-4" />
                {t.web.templates.addTemplate}
              </Button>
              <Button
                variant="outline"
                onClick={() => void uploadZip()}
                disabled={busyId === 'upload'}
              >
                {busyId === 'upload' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {t.web.templates.uploadZip}
              </Button>
              <Button
                variant="outline"
                onClick={() => void loadLocalFile()}
                disabled={busyId === 'load-file'}
              >
                {busyId === 'load-file' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileUp className="h-4 w-4" />
                )}
                {t.web.templates.loadFromFile}
              </Button>
            </>
          )}
          {canInstall && (
            <Button variant="outline" onClick={() => setUrlOpen(true)}>
              <Link2 className="h-4 w-4" />
              {t.web.templates.installFromUrl}
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
        {canCreate && <p>{t.web.templates.uploadHint}</p>}
        {canCreate && <p>{t.web.templates.loadFileHint}</p>}
      </div>

      {loading && <PageLoading />}
      {!loading && error && <ErrorState message={error} onRetry={reload} />}
      {!loading && !error && (!templates || templates.length === 0) && (
        <Card>
          <EmptyState title={t.web.templates.noTemplates} />
        </Card>
      )}

      {!loading && !error && templates && templates.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {templates.map((tpl) => {
            const busy = busyId === tpl.id
            return (
              <Card key={tpl.id} className="flex flex-col">
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="flex min-w-0 items-center gap-2 text-base">
                      <FileCode2 className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{tpl.name}</span>
                    </CardTitle>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1">
                      {tpl.isDefault && (
                        <Badge variant="success" className="gap-1">
                          <Star className="h-3 w-3" />
                          {t.web.templates.defaultBadge}
                        </Badge>
                      )}
                      <Badge variant={sourceVariant(tpl.templateType)}>
                        {sourceLabel(tpl.templateType, t)}
                      </Badge>
                    </div>
                  </div>
                  <CardDescription className="text-xs">
                    {new Date(tpl.createdAt).toLocaleDateString()}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col justify-end gap-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPreview(tpl)}
                    >
                      <Eye className="h-3.5 w-3.5" />
                      {t.web.templates.preview}
                    </Button>
                    {canUpdate && !tpl.isDefault && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void setDefault(tpl)}
                        disabled={busy}
                      >
                        {busy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Star className="h-3.5 w-3.5" />
                        )}
                        {t.web.templates.setDefault}
                      </Button>
                    )}
                    {canUpdate && tpl.updatable && tpl.templateType !== 'builtin' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => void updateFromManifest(tpl)}
                        disabled={busy}
                      >
                        {busy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <RefreshCw className="h-3.5 w-3.5" />
                        )}
                        {t.web.templates.updateFromManifest}
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget(tpl)}
                        disabled={busy || tpl.templateType === 'builtin'}
                        title={
                          tpl.templateType === 'builtin'
                            ? t.web.templates.builtinHint
                            : t.web.templates.deleteConfirmTitle
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t.common.delete}
                      </Button>
                    )}
                  </div>
                  {tpl.templateType === 'builtin' && (
                    <p className="text-xs text-muted-foreground">{t.web.templates.builtinHint}</p>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <CreateTemplateDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={reload}
      />
      <InstallFromUrlDialog open={urlOpen} onOpenChange={setUrlOpen} onInstalled={reload} />
      <PreviewDialog template={preview} onOpenChange={(v) => !v && setPreview(null)} />
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title={t.web.templates.deleteConfirmTitle}
        description={t.web.templates.deleteConfirmDesc}
        confirmLabel={t.common.delete}
        loading={deleting}
        onConfirm={doDelete}
      />
    </div>
  )
}
