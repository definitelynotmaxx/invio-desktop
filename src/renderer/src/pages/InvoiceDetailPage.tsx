import { useState } from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  ArrowLeft,
  Ban,
  Check,
  CheckCircle2,
  CloudOff,
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileMinus2,
  FileText,
  Loader2,
  Mail,
  Pencil,
  Printer,
  Send,
  Trash2,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
import { PageLoading } from '@/components/loading'
import { ErrorState } from '@/components/error-state'
import { EmptyState } from '@/components/empty-state'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { EmailDialog } from '@/components/email-dialog'
import { StatusBadge } from '@/components/status-badge'
import { openPublicLink } from '@/components/document-row-actions'
import {
  apiErrorMessage,
  deleteInvoice,
  fetchInvoice,
  fetchInvoiceHtml,
  fetchSettings,
  fetchXmlProfiles
} from '@/api'
import {
  acceptQuoteDocument,
  convertQuoteDocument,
  createCreditNoteDocument,
  declineQuoteDocument,
  duplicateDocument,
  markDocumentStatus,
  publishDocument,
  saveDocumentPdf,
  saveDocumentXml,
  unpublishDocument,
  voidDocument
} from '@/lib/document-mutations'
import type {
  InvoiceStatus,
  InvoiceWithDetails,
  SettingsMap,
  XmlProfile
} from '@/api/types'
import { useCan } from '@/store/authStore'
import { baseUrl } from '@/store/configStore'
import { useAsync } from '@/lib/hooks'
import { formatDate, formatMoney, normalizeCurrencyCode, resolvePaymentTerms } from '@/lib/format'
import {
  buildPublicLink,
  canCreateCreditNoteFor,
  canDeleteDocument,
  canEditDocument,
  canMarkPaid,
  canVoidDocument,
  documentDueDate,
  documentIssueDate,
  isCreditNote,
  isQuote,
  signedTotal
} from '@/lib/documents'
import { copyText } from '@/lib/download'
import { useTranslation } from '@/lib/i18n'
import { PluginSlot, emitPluginEvent, useHasPluginSlot } from '@/plugins'

const DEFAULT_XML_PROFILE = '__default__'

export function InvoiceDetailPage({
  documentType
}: {
  documentType: 'invoice' | 'quote'
}): React.JSX.Element {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { t, language } = useTranslation()
  const can = useCan()

  const detailState = useAsync<InvoiceWithDetails>(
    () =>
      fetchInvoice(id!).catch((err: unknown) => {
        throw new Error(apiErrorMessage(err))
      }),
    [id]
  )
  const settingsState = useAsync<SettingsMap>(() => fetchSettings().catch(() => ({})), [])
  const profilesState = useAsync<XmlProfile[]>(
    () =>
      fetchXmlProfiles().catch(() => []),
    []
  )

  const [busy, setBusy] = useState(false)
  const [emailOpen, setEmailOpen] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [payMethod, setPayMethod] = useState('')
  const [voidOpen, setVoidOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [convertOpen, setConvertOpen] = useState(false)
  const [xmlProfile, setXmlProfile] = useState<string>(DEFAULT_XML_PROFILE)
  const [xmlBusy, setXmlBusy] = useState(false)
  const [htmlOpen, setHtmlOpen] = useState(false)
  const [html, setHtml] = useState<string | null>(null)
  const [htmlLoading, setHtmlLoading] = useState(false)
  const [htmlError, setHtmlError] = useState<string | null>(null)

  const hasDetailActions = useHasPluginSlot('invoiceDetailActions')
  const hasDetailSections = useHasPluginSlot('invoiceDetailSections')

  const settings = settingsState.data ?? {}
  const allowProtected = settings.allowProtectedInvoiceChanges === 'true'
  const profiles = profilesState.data ?? []

  const doc = detailState.data
  const quoteDoc = doc ? isQuote(doc) : documentType === 'quote'
  const creditDoc = doc ? isCreditNote(doc) : false
  const resource = quoteDoc ? 'quotes' : 'invoices'
  const basePath = quoteDoc ? '/quotes' : '/invoices'

  const reload = detailState.reload

  const reloadDetail = async (): Promise<InvoiceWithDetails | null> => {
    try {
      const fresh = await fetchInvoice(id!)
      reload()
      return fresh
    } catch {
      reload()
      return null
    }
  }

  const run = async (fn: () => Promise<void>, successMessage?: string): Promise<void> => {
    setBusy(true)
    try {
      await fn()
      if (successMessage) toast.success(successMessage)
      reload()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const loadHtml = async (): Promise<void> => {
    setHtmlLoading(true)
    setHtmlError(null)
    try {
      setHtml(await fetchInvoiceHtml(id!))
    } catch (err) {
      setHtml(null)
      setHtmlError(apiErrorMessage(err))
    } finally {
      setHtmlLoading(false)
    }
  }

  const openHtml = (): void => {
    setHtmlOpen(true)
    setHtml(null)
    void loadHtml()
  }

  if (!can(documentType === 'quote' ? 'quotes' : 'invoices', 'read')) {
    return <ErrorState message={t.web.errors.noPermission} />
  }

  if (detailState.loading) return <PageLoading />
  if (detailState.error || !doc) {
    return <ErrorState message={detailState.error ?? t.web.detail.notFound} onRetry={reload} />
  }

  const title = quoteDoc
    ? t.web.detail.quoteTitle
    : creditDoc
      ? t.web.detail.creditNoteTitle
      : t.web.detail.invoiceTitle

  const canUpdate = can(resource, 'update')
  const canDelete = can(resource, 'delete')
  const canPublish = can(resource, 'publish')
  const canVoid = can(resource, 'void')
  const canExport = can(resource, 'export')
  const canCreate = can(resource, 'create')
  const canInvoiceCreate = can('invoices', 'create')

  const editable = canEditDocument(doc, { canUpdate, allowProtectedInvoiceChanges: allowProtected })
  const deletable = canDeleteDocument(doc, { canDelete, allowProtectedInvoiceChanges: allowProtected })
  const creditNoteAllowed = canCreateCreditNoteFor(doc, { canCreate: canInvoiceCreate })
  const voidable = canVoidDocument(doc, { canVoid })
  const paidAllowed = canUpdate && canMarkPaid(doc)
  const markSentAllowed = canUpdate && doc.status === 'draft'
  const markCompleteAllowed =
    canUpdate && !quoteDoc && !creditDoc && (doc.status === 'sent' || doc.status === 'overdue')
  const quoteDecisionAllowed =
    quoteDoc && canUpdate && (doc.status === 'sent' || doc.status === 'expired')
  const convertAllowed =
    quoteDoc &&
    canInvoiceCreate &&
    (doc.status === 'sent' || doc.status === 'expired' || doc.status === 'accepted')
  const publishAllowed = canPublish && doc.status === 'draft'
  const unpublishAllowed = canPublish && (doc.status === 'sent' || doc.status === 'overdue')
  const hasPublicLink =
    doc.status !== 'draft' && doc.status !== 'voided' && Boolean(doc.shareToken)
  const publicLink = buildPublicLink(baseUrl(), doc.shareToken)

  const issueDate = documentIssueDate(doc)
  const dueDate = documentDueDate(doc)
  const currency = normalizeCurrencyCode(doc.currency)
  const resolvedTerms = resolvePaymentTerms(doc.paymentTerms, {
    issueDate,
    dueDate,
    language,
    dateFormat: settings.dateFormat
  })

  const statusLabels: Record<InvoiceStatus, string> = {
    draft: t.web.status.draft,
    sent: t.web.status.sent,
    complete: t.web.status.complete,
    paid: t.web.status.paid,
    overdue: t.web.status.overdue,
    voided: t.web.status.voided,
    accepted: t.web.status.accepted,
    declined: t.web.status.declined,
    expired: t.web.status.expired
  }

  const doStatus = async (status: InvoiceStatus, message?: string): Promise<void> => {
    await run(async () => {
      const updated = await markDocumentStatus(doc.id, status)
      emitPluginEvent('onInvoiceUpdated', { invoice: updated })
    }, message)
  }

  const doPaid = async (): Promise<void> => {
    setBusy(true)
    try {
      const updated = await markDocumentStatus(doc.id, 'paid', payMethod)
      emitPluginEvent('onInvoiceUpdated', { invoice: updated })
      emitPluginEvent('onInvoicePaid', { invoice: updated })
      toast.success(t.web.detail.paidToast)
      setPayOpen(false)
      setPayMethod('')
      reload()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const doAccept = async (): Promise<void> => {
    await run(async () => {
      const updated = await acceptQuoteDocument(doc.id)
      emitPluginEvent('onInvoiceUpdated', { invoice: updated })
    }, t.web.detail.acceptedToast)
  }

  const doDecline = async (): Promise<void> => {
    await run(async () => {
      const updated = await declineQuoteDocument(doc.id)
      emitPluginEvent('onInvoiceUpdated', { invoice: updated })
    }, t.web.detail.declinedToast)
  }

  const doPublish = async (): Promise<void> => {
    await run(async () => {
      const { result, invoice } = await publishDocument(doc.id)
      emitPluginEvent('onInvoicePublished', { invoice })
      emitPluginEvent('onInvoiceUpdated', { invoice })
      const link = buildPublicLink(baseUrl(), result.shareToken)
      if (link && (await copyText(link))) toast.success(t.web.detail.copied)
    }, t.web.detail.publishedToast)
  }

  const doUnpublish = async (): Promise<void> => {
    await run(async () => {
      const updated = await unpublishDocument(doc.id)
      emitPluginEvent('onInvoiceUpdated', { invoice: updated })
    }, t.web.detail.unpublishedToast)
  }

  const doVoid = async (): Promise<void> => {
    setBusy(true)
    try {
      const updated = await voidDocument(doc.id)
      emitPluginEvent('onInvoiceVoided', { invoice: updated })
      emitPluginEvent('onInvoiceUpdated', { invoice: updated })
      toast.success(t.web.detail.voidedToast)
      setVoidOpen(false)
      reload()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const doDelete = async (): Promise<void> => {
    setBusy(true)
    try {
      await deleteInvoice(doc.id)
      toast.success(t.web.detail.deleted)
      setDeleteOpen(false)
      navigate(basePath)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const doDuplicate = async (): Promise<void> => {
    setBusy(true)
    try {
      const copy = await duplicateDocument(doc.id)
      toast.success(t.web.detail.duplicated)
      navigate(`${basePath}/${copy.id}/edit`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const doCreditNote = async (): Promise<void> => {
    setBusy(true)
    try {
      const note = await createCreditNoteDocument(doc.id)
      toast.success(t.web.detail.creditNoteCreated)
      navigate(`/invoices/${note.id}`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const doConvert = async (): Promise<void> => {
    setBusy(true)
    try {
      const invoice = await convertQuoteDocument(doc.id)
      toast.success(t.web.detail.convertedToast)
      setConvertOpen(false)
      navigate(`/invoices/${invoice.id}`)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const doDownloadPdf = async (): Promise<void> => {
    setBusy(true)
    try {
      if (await saveDocumentPdf(doc.id)) toast.success(t.web.detail.pdfSaved)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const doDownloadXml = async (): Promise<void> => {
    setXmlBusy(true)
    try {
      const profile = xmlProfile === DEFAULT_XML_PROFILE ? undefined : xmlProfile
      if (await saveDocumentXml(doc.id, profile)) toast.success(t.web.detail.xmlSaved)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setXmlBusy(false)
    }
  }

  const copyLink = async (): Promise<void> => {
    if (!publicLink) {
      toast.error(t.web.detail.shareTokenMissing)
      return
    }
    if (await copyText(publicLink)) toast.success(t.web.detail.copied)
    else toast.error(t.web.detail.actionError)
  }

  const openLink = (): void => {
    if (!openPublicLink(doc.shareToken)) toast.error(t.web.detail.shareTokenMissing)
  }

  const openPaypalUrl = (url: string | undefined): void => {
    if (!url || !/^https?:\/\//i.test(url)) return
    void window.api.shell.openExternal(url).catch((err: unknown) => {
      toast.error(apiErrorMessage(err))
    })
  }

  const handleEmailSent = (): void => {
    void reloadDetail().then((fresh) => {
      if (!fresh) return
      emitPluginEvent('onInvoiceEmailed', { invoice: fresh })
      emitPluginEvent('onInvoiceUpdated', { invoice: fresh })
    })
  }

  const emailSubject = `${title} ${doc.invoiceNumber ?? ''}`.trim()
  const signed = signedTotal(doc)

  return (
    <div className="space-y-6">
      <Button
        variant="ghost"
        size="sm"
        className="gap-2"
        onClick={() => navigate(basePath)}
      >
        <ArrowLeft className="h-4 w-4" /> {t.web.detail.back}
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold">
              {title} {doc.invoiceNumber || '—'}
            </h1>
            <StatusBadge status={doc.status} dueDate={dueDate} />
            <Badge variant={hasPublicLink ? 'success' : 'outline'}>
              {hasPublicLink ? t.web.detail.published : t.web.detail.notPublished}
            </Badge>
            {creditDoc && <Badge variant="warning">{t.web.docType.credit_note}</Badge>}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {doc.customer?.name}
            {issueDate ? ` · ${formatDate(issueDate, settings.dateFormat)}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {editable && (
            <Button variant="outline" onClick={() => navigate(`${basePath}/${doc.id}/edit`)}>
              <Pencil className="h-4 w-4" /> {t.web.detail.edit}
            </Button>
          )}
          {canExport && (
            <>
              <Button variant="outline" onClick={() => void doDownloadPdf()} disabled={busy}>
                <Download className="h-4 w-4" /> {t.web.detail.downloadPdf}
              </Button>
              <Button variant="outline" onClick={() => navigate(`/print/${doc.id}`)}>
                <Printer className="h-4 w-4" /> {t.web.detail.print}
              </Button>
              <Button variant="outline" onClick={() => setEmailOpen(true)}>
                <Mail className="h-4 w-4" /> {t.web.detail.sendEmail}
              </Button>
              <Button variant="outline" onClick={openHtml}>
                <Eye className="h-4 w-4" /> {t.web.detail.viewHtml}
              </Button>
            </>
          )}
          {publishAllowed && (
            <Button variant="outline" onClick={() => void doPublish()} disabled={busy}>
              <CloudUpload className="h-4 w-4" /> {t.web.detail.publish}
            </Button>
          )}
          {unpublishAllowed && (
            <Button variant="outline" onClick={() => void doUnpublish()} disabled={busy}>
              <CloudOff className="h-4 w-4" /> {t.web.detail.unpublish}
            </Button>
          )}
        </div>
      </div>

      {hasPublicLink && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">{t.web.detail.shareLink}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-md bg-muted px-3 py-1.5 text-xs">
              {publicLink}
            </code>
            <Button variant="outline" size="sm" onClick={() => void copyLink()}>
              <Copy className="h-4 w-4" /> {t.web.detail.copyLink}
            </Button>
            <Button variant="outline" size="sm" onClick={openLink}>
              <ExternalLink className="h-4 w-4" /> {t.web.detail.openLink}
            </Button>
            <p className="w-full text-xs text-muted-foreground">{t.web.detail.shareLinkHint}</p>
          </CardContent>
        </Card>
      )}

      {(markSentAllowed ||
        markCompleteAllowed ||
        paidAllowed ||
        quoteDecisionAllowed ||
        convertAllowed ||
        voidable ||
        creditNoteAllowed ||
        canCreate ||
        deletable ||
        hasDetailActions) && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t.common.actions}</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center gap-2">
            {markSentAllowed && (
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void doStatus('sent', t.web.detail.sentToast)}
              >
                <Send className="h-4 w-4" /> {t.web.detail.markSentShort}
              </Button>
            )}
            {markCompleteAllowed && (
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => void doStatus('complete', t.web.detail.completeToast)}
              >
                <CheckCircle2 className="h-4 w-4" /> {t.web.detail.markCompleteShort}
              </Button>
            )}
            {paidAllowed && (
              <Button variant="outline" size="sm" disabled={busy} onClick={() => setPayOpen(true)}>
                <CheckCircle2 className="h-4 w-4" /> {t.web.detail.markPaidShort}
              </Button>
            )}
            {quoteDecisionAllowed && (
              <>
                <Button variant="outline" size="sm" disabled={busy} onClick={() => void doAccept()}>
                  <Check className="h-4 w-4" /> {t.web.detail.acceptShort}
                </Button>
                <Button variant="outline" size="sm" disabled={busy} onClick={() => void doDecline()}>
                  <X className="h-4 w-4" /> {t.web.detail.declineShort}
                </Button>
              </>
            )}
            {convertAllowed && (
              <Button
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={() => setConvertOpen(true)}
              >
                <FileText className="h-4 w-4" /> {t.web.detail.convertToInvoice}
              </Button>
            )}
            {creditNoteAllowed && (
              <Button variant="outline" size="sm" disabled={busy} onClick={() => void doCreditNote()}>
                <FileMinus2 className="h-4 w-4" /> {t.web.detail.createCreditNote}
              </Button>
            )}
            {canCreate && (
              <Button variant="outline" size="sm" disabled={busy} onClick={() => void doDuplicate()}>
                <Copy className="h-4 w-4" /> {t.web.detail.duplicate}
              </Button>
            )}
            {voidable && (
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                disabled={busy}
                onClick={() => setVoidOpen(true)}
              >
                <Ban className="h-4 w-4" /> {t.web.detail.voidDocument}
              </Button>
            )}
            {deletable && (
              <Button
                variant="outline"
                size="sm"
                className="text-destructive hover:text-destructive"
                disabled={busy}
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="h-4 w-4" /> {t.common.delete}
              </Button>
            )}
            {hasDetailActions && (
              <div className="flex flex-wrap items-center gap-2 border-l pl-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t.web.detail.pluginActions}
                </span>
                <PluginSlot
                  name="invoiceDetailActions"
                  props={{ invoice: doc, refresh: reload }}
                />
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t.web.detail.customer}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="font-medium">
              {doc.customerId && can('customers', 'read') ? (
                <Link to={`/customers/${doc.customerId}`} className="hover:underline">
                  {doc.customer?.name ?? '—'}
                </Link>
              ) : (
                (doc.customer?.name ?? '—')
              )}
            </p>
            {doc.customer?.contactName && <p>{doc.customer.contactName}</p>}
            {doc.customer?.email && (
              <p className="text-muted-foreground">{doc.customer.email}</p>
            )}
            {doc.customer?.address && (
              <p className="whitespace-pre-line text-muted-foreground">
                {doc.customer.address}
                {doc.customer.city || doc.customer.postalCode
                  ? `\n${[doc.customer.postalCode, doc.customer.city].filter(Boolean).join(' ')}`
                  : ''}
                {doc.customer.countryCode ? `\n${doc.customer.countryCode}` : ''}
              </p>
            )}
            {doc.customer?.taxId && (
              <p className="text-muted-foreground">{t.customerForm.vatIdLabel}: {doc.customer.taxId}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t.web.detail.invoiceTitle}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">{t.web.detail.issueDate}</span>
              <span>{formatDate(issueDate, settings.dateFormat)}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">
                {quoteDoc ? t.web.detail.validUntil : t.web.detail.dueDate}
              </span>
              <span>{formatDate(dueDate, settings.dateFormat)}</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">{t.web.detail.currency}</span>
              <span>{currency}</span>
            </div>
            {doc.paidWith && (
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">{t.web.detail.paymentMethodLabel}</span>
                <span>{doc.paidWith}</span>
              </div>
            )}
            {doc.locale && (
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">{t.web.form.locale}</span>
                <span>{doc.locale}</span>
              </div>
            )}
            {doc.statusHistory && doc.statusHistory.length > 0 && (
              <div className="pt-2">
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {t.web.detail.statusHistory}
                </p>
                <ul className="space-y-1">
                  {doc.statusHistory.map((entry) => (
                    <li key={entry.id} className="flex justify-between gap-2 text-xs">
                      <span>
                        {statusLabels[entry.status as InvoiceStatus] ?? entry.status}
                        {entry.paymentMethod ? ` · ${entry.paymentMethod}` : ''}
                        {entry.note ? ` · ${entry.note}` : ''}
                      </span>
                      <span className="text-muted-foreground">
                        {formatDate(entry.changedAt, settings.dateFormat)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{t.web.detail.items}</CardTitle>
        </CardHeader>
        <CardContent>
          {doc.items.length === 0 ? (
            <EmptyState title={t.web.detail.noEntries} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t.web.form.itemDescription}</TableHead>
                  <TableHead className="text-right">{t.web.detail.qty}</TableHead>
                  <TableHead>{t.web.detail.unit}</TableHead>
                  <TableHead className="text-right">{t.web.detail.unitPrice}</TableHead>
                  <TableHead className="text-right">{t.web.detail.tax}</TableHead>
                  <TableHead className="text-right">{t.web.detail.lineTotal}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {doc.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <p className="font-medium">{item.description}</p>
                      {item.notes && (
                        <p className="text-xs text-muted-foreground">{item.notes}</p>
                      )}
                    </TableCell>
                    <TableCell className="text-right">{item.quantity}</TableCell>
                    <TableCell>{item.unit || '—'}</TableCell>
                    <TableCell className="text-right">
                      {formatMoney(item.unitPrice, currency)}
                    </TableCell>
                    <TableCell className="text-right">
                      {item.taxes && item.taxes.length > 0
                        ? item.taxes.map((tx) => `${tx.percent} %`).join(' + ')
                        : `${doc.taxRate ?? 0} %`}
                    </TableCell>
                    <TableCell className="text-right font-medium">
                      {formatMoney(item.lineTotal, currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          <div className="ml-auto mt-4 w-full max-w-xs space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{t.web.detail.subtotal}</span>
              <span>{formatMoney(doc.subtotal, currency)}</span>
            </div>
            {doc.discountAmount > 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t.web.detail.discount}</span>
                <span>-{formatMoney(doc.discountAmount, currency)}</span>
              </div>
            )}
            {doc.taxAmount !== 0 && (
              <div className="flex justify-between">
                <span className="text-muted-foreground">{t.web.detail.tax}</span>
                <span>{formatMoney(doc.taxAmount, currency)}</span>
              </div>
            )}
            <div className="flex justify-between border-t pt-1.5 text-base font-semibold">
              <span>{t.web.detail.total}</span>
              <span className={creditDoc ? 'text-destructive' : undefined}>
                {formatMoney(signed, currency)}
              </span>
            </div>
          </div>
        </CardContent>
      </Card>

      {(doc.paymentTerms || doc.notes) && (
        <div className="grid gap-6 md:grid-cols-2">
          {doc.paymentTerms && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{t.web.detail.paymentTerms}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm">{resolvedTerms}</p>
              </CardContent>
            </Card>
          )}
          {doc.notes && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{t.web.detail.notes}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm">{doc.notes}</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {!quoteDoc && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t.web.detail.xmlDownloads}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {profiles.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {t.web.settingsServer.noXmlProfiles}
              </p>
            ) : (
              <div className="grid max-w-sm gap-2">
                <Label htmlFor="detail-xml-profile">{t.web.detail.xmlProfile}</Label>
                <Select value={xmlProfile} onValueChange={setXmlProfile}>
                  <SelectTrigger id="detail-xml-profile">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={DEFAULT_XML_PROFILE}>
                      {t.web.form.localeDefault}
                    </SelectItem>
                    {profiles.map((profile) => (
                      <SelectItem key={profile.id} value={profile.id}>
                        {profile.name} ({profile.fileExtension})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <Button
              variant="outline"
              size="sm"
              disabled={xmlBusy || !canExport}
              onClick={() => void doDownloadXml()}
            >
              {xmlBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              {t.web.detail.downloadXml}
            </Button>
          </CardContent>
        </Card>
      )}

      {quoteDoc && (
        <p className="text-sm text-muted-foreground">{t.web.detail.noXmlForQuote}</p>
      )}

      {(doc.creditedInvoice ||
        (doc.creditNotes && doc.creditNotes.length > 0) ||
        doc.quote ||
        (doc.invoices && doc.invoices.length > 0)) && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t.web.detail.references}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            {doc.creditedInvoice && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {t.web.detail.creditedInvoice}
                </p>
                <Link to={`/invoices/${doc.creditedInvoice.id}`} className="text-primary hover:underline">
                  {doc.creditedInvoice.invoiceNumber}
                </Link>
              </div>
            )}
            {doc.creditNotes && doc.creditNotes.length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {t.web.detail.creditNotesFor}
                </p>
                <div className="flex flex-wrap gap-2">
                  {doc.creditNotes.map((ref) => (
                    <Link
                      key={ref.id}
                      to={`/invoices/${ref.id}`}
                      className="text-primary hover:underline"
                    >
                      {ref.invoiceNumber}
                    </Link>
                  ))}
                </div>
              </div>
            )}
            {doc.quote && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {t.web.detail.quote}
                </p>
                <Link to={`/quotes/${doc.quote.id}`} className="text-primary hover:underline">
                  {doc.quote.invoiceNumber}
                </Link>
              </div>
            )}
            {doc.invoices && doc.invoices.length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  {t.web.detail.invoicesFromQuote}
                </p>
                <div className="flex flex-wrap gap-2">
                  {doc.invoices.map((ref) => (
                    <Link
                      key={ref.id}
                      to={`/invoices/${ref.id}`}
                      className="text-primary hover:underline"
                    >
                      {ref.invoiceNumber}
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {doc.paypal && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{t.web.detail.paypal}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-muted-foreground">{t.web.detail.paypalStatus}</span>
              <span>{doc.paypal.status}</span>
            </div>
            {doc.paypal.paypalNumber && (
              <div className="flex justify-between gap-4">
                <span className="text-muted-foreground">{t.web.detail.paypalNumber}</span>
                <span>{doc.paypal.paypalNumber}</span>
              </div>
            )}
            {doc.paypal.lastError && (
              <p className="text-destructive">
                {t.web.detail.paypalError}: {doc.paypal.lastError}
              </p>
            )}
            {doc.paypal.payerUrl && /^https?:\/\//i.test(doc.paypal.payerUrl) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => openPaypalUrl(doc.paypal?.payerUrl)}
              >
                <ExternalLink className="h-4 w-4" /> {t.web.detail.paypalPayerUrl}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {hasDetailSections && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
            {t.web.form.pluginSections}
          </h2>
          <PluginSlot name="invoiceDetailSections" props={{ invoice: doc }} />
        </section>
      )}

      <ConfirmDialog
        open={voidOpen}
        onOpenChange={setVoidOpen}
        title={t.web.detail.voidConfirmTitle}
        description={t.web.detail.voidConfirmDesc}
        confirmLabel={t.web.detail.voidDocument}
        cancelLabel={t.common.cancel}
        loading={busy}
        onConfirm={doVoid}
      />

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title={t.web.detail.deleteConfirmTitle}
        description={t.web.detail.deleteConfirmDesc}
        confirmLabel={t.common.delete}
        cancelLabel={t.common.cancel}
        loading={busy}
        onConfirm={doDelete}
      />

      <ConfirmDialog
        open={convertOpen}
        onOpenChange={setConvertOpen}
        title={t.web.detail.convertConfirmTitle}
        description={t.web.detail.convertConfirmDesc}
        confirmLabel={t.web.detail.convertToInvoice}
        cancelLabel={t.common.cancel}
        loading={busy}
        onConfirm={doConvert}
      />

      <Dialog open={payOpen} onOpenChange={(v) => !busy && setPayOpen(v)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t.web.detail.confirmPayTitle}</DialogTitle>
            <DialogDescription>{t.web.detail.confirmPayDesc}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-2">
            <Label htmlFor="detail-pay-method">{t.web.detail.paymentMethod}</Label>
            <Input
              id="detail-pay-method"
              value={payMethod}
              onChange={(e) => setPayMethod(e.target.value)}
              placeholder={t.web.detail.paymentMethodPlaceholder}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={busy} onClick={() => setPayOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button disabled={busy} onClick={() => void doPaid()}>
              {busy && <Loader2 className="h-4 w-4 animate-spin" />}
              {t.web.detail.markPaid}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={htmlOpen} onOpenChange={(v) => !busy && setHtmlOpen(v)}>
        <DialogContent className="max-h-[92vh] max-w-4xl p-0">
          <DialogHeader className="border-b px-6 py-4">
            <DialogTitle>{t.web.detail.htmlPreview}</DialogTitle>
            <DialogDescription>{doc.invoiceNumber}</DialogDescription>
          </DialogHeader>
          <div className="min-h-[50vh] p-4">
            {htmlLoading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> {t.web.detail.htmlLoading}
              </div>
            ) : htmlError ? (
              <div className="space-y-3 py-6 text-center">
                <p className="text-sm text-destructive">{htmlError}</p>
                <Button variant="outline" size="sm" onClick={() => void loadHtml()}>
                  {t.common.refresh}
                </Button>
              </div>
            ) : (
              <iframe
                title={t.web.detail.htmlPreview}
                srcDoc={html ?? ''}
                sandbox=""
                className="h-[70vh] w-full rounded-md border bg-white"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {emailOpen && (
        <EmailDialog
          open={emailOpen}
          onOpenChange={setEmailOpen}
          invoiceId={doc.id}
          invoiceNumber={doc.invoiceNumber}
          defaultTo={doc.customer?.email}
          defaultSubject={emailSubject}
          onSent={handleEmailSent}
        />
      )}
    </div>
  )
}
