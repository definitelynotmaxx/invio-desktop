import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { api, apiErrorMessage } from '@/api'
import {
  InvoicePreviewContent,
  computePreviewTotals,
  type PreviewInvoice
} from '@/components/invoice-preview'
import { formatMoney, formatDate } from '@/lib/format'
import { useTranslation } from '@/lib/i18n'

/**
 * Live-Vorschau-Panel für das Rechnungs-/Angebotsformular (ab Breakpoint xl).
 *
 * Rendert das ECHTE, serverseitig gerenderte Template (POST /templates/:id/preview)
 * in A4-Proportionen. Nur wenn kein Default-Template gesetzt ist oder der Server
 * nicht antwortet, wird auf das lokale `InvoicePreviewContent` zurückgefallen.
 *
 * ---------------------------------------------------------------------------
 * previewTemplate()-Payload (empirisch am Invio-Backend ermittelt, Stand 2026-12)
 * ---------------------------------------------------------------------------
 * Der Endpoint `POST /api/v1/templates/:id/preview` erwartet KEIN
 * CreateInvoiceRequest-Objekt. Er nimmt einen FLACHEN Template-Kontext entgegen,
 * der per `{ ...sampleData, ...data }` über die serverseitigen Beispieldaten
 * gemergt und dann durch den Mustache-ähnlichen Renderer geschickt wird.
 * Es gibt KEIN `customerId`-Auflösen und KEINEN verschachtelten `customer`-Block.
 *
 * Wichtige Keys (siehe `backend/src/utils/pdf.ts#buildContext`):
 *   companyName/companyAddress/companyCity/companyPostalCode/companyPostalCity/
 *   companyEmail/companyPhone/companyTaxId
 *   invoiceNumber/issueDate/dueDate/currency/status
 *   customerName/customerEmail/customerPhone/customerAddress/customerPostalCity/
 *   customerCountryCode/customerTaxId/...
 *   items: [{ description, quantity, unit, unitPrice, lineTotal, notes }]
 *   subtotal/discountAmount/discountPercentage/taxRate/taxAmount/total (als
 *   vorformatierte Strings!), hasDiscount/hasTax/hasItemUnits
 *   paymentTerms/paymentMethods/bankAccount/notes
 *   labels (Objekt, sonst bleiben alle Überschriften leer), locale,
 *   highlightColor, logoUrl
 *
 * Wichtig: Die Werte werden NICHT server-seitig nachformatiert (der Preview-Pfad
 * ruft buildContext nicht auf), daher senden wir Beträge/Daten bereits als
 * Strings – analog zu buildContext. `labels` wird mitgeschickt, weil der Preview-
 * Endpoint selbst keine Labels injiziert (sonst bleiben z. B. "Rechnung",
 * "Rechnung an", "Zwischensumme" leer).
 */
const DESIGN_WIDTH = 794 // A4 Breite @ 96dpi
const DESIGN_HEIGHT = 1123 // A4 Höhe @ 96dpi
const PREVIEW_DEBOUNCE_MS = 500

/** Spiegelt `backend/src/i18n/locales/{de,en}.json` (InvoiceLabels). */
const INVOICE_TEMPLATE_LABELS: Record<'de' | 'en', Record<string, string>> = {
  de: {
    invoiceTitle: 'Rechnung',
    invoiceNumberLabel: 'Rechnungsnummer',
    invoiceNumberShortLabel: 'Rechnung #',
    invoiceDateLabel: 'Rechnungsdatum',
    dateLabel: 'Datum',
    dueDateLabel: 'Fällig am',
    dueShortLabel: 'Fällig',
    referenceLabel: 'Referenz',
    billToHeading: 'Rechnung an',
    itemsHeading: 'Rechnungsdetails',
    itemHeaderDescription: 'Beschreibung',
    itemHeaderQuantity: 'Menge',
    itemHeaderQuantityShort: 'Menge',
    itemHeaderUnit: 'Einheit',
    itemHeaderUnitPrice: 'Einzelpreis',
    itemHeaderUnitPriceShort: 'Preis',
    itemHeaderAmount: 'Betrag',
    itemHeaderTax: 'Steuer',
    summaryHeading: 'Rechnungsübersicht',
    subtotalLabel: 'Zwischensumme',
    discountLabel: 'Rabatt',
    taxLabel: 'Steuer',
    totalLabel: 'Gesamt',
    statusLabel: 'Status',
    taxSummaryHeading: 'Steuerübersicht',
    taxableLabel: 'Steuerpflichtig',
    taxAmountLabel: 'Steuerbetrag',
    taxIdLabel: 'Steuer-ID',
    outstandingBalanceLabel: 'Offener Saldo',
    paymentInformationHeading: 'Zahlungsinformationen',
    paymentMethodsLabel: 'Zahlungsmethoden',
    paymentMethodsPrefix: 'Methoden:',
    bankAccountLabel: 'Bankkonto',
    bankAccountPrefix: 'Bank:',
    girocodeLabel: 'Mit Banking-App scannen und bezahlen',
    paypalLabel: 'Scannen und mit PayPal bezahlen',
    paymentTermsLabel: 'Zahlungsbedingungen',
    notesHeading: 'Notizen',
    thankYouNote: 'Vielen Dank für Ihr Vertrauen!',
    creditNoteTitle: 'Rechnungskorrektur',
    creditNoteNumberLabel: 'Nummer der Rechnungskorrektur',
    creditNoteNumberShortLabel: 'Korrektur-Nr.',
    creditNoteDateLabel: 'Datum der Rechnungskorrektur',
    creditNoteItemsHeading: 'Details der Rechnungskorrektur',
    creditNoteSummaryHeading: 'Zusammenfassung',
    creditNoteReferenceLabel: 'Korrektur zu Rechnung',
    quoteTitle: 'Angebot',
    quoteNumberLabel: 'Angebotsnummer',
    quoteNumberShortLabel: 'Angebots-Nr.',
    quoteDateLabel: 'Angebotsdatum',
    quoteValidUntilLabel: 'Gültig bis',
    quoteItemsHeading: 'Angebotsdetails',
    quoteSummaryHeading: 'Zusammenfassung',
    quoteBillToHeading: 'Angebot für'
  },
  en: {
    invoiceTitle: 'Invoice',
    invoiceNumberLabel: 'Invoice Number',
    invoiceNumberShortLabel: 'Invoice #',
    invoiceDateLabel: 'Invoice Date',
    dateLabel: 'Date',
    dueDateLabel: 'Due Date',
    dueShortLabel: 'Due',
    referenceLabel: 'Reference',
    billToHeading: 'Bill To',
    itemsHeading: 'Invoice Details',
    itemHeaderDescription: 'Description',
    itemHeaderQuantity: 'Quantity',
    itemHeaderQuantityShort: 'Qty',
    itemHeaderUnit: 'Unit',
    itemHeaderUnitPrice: 'Unit Price',
    itemHeaderUnitPriceShort: 'Rate',
    itemHeaderAmount: 'Amount',
    itemHeaderTax: 'Tax',
    summaryHeading: 'Invoice Summary',
    subtotalLabel: 'Subtotal',
    discountLabel: 'Discount',
    taxLabel: 'Tax',
    totalLabel: 'Total',
    statusLabel: 'Status',
    taxSummaryHeading: 'Tax Summary',
    taxableLabel: 'Taxable',
    taxAmountLabel: 'Tax Amount',
    taxIdLabel: 'Tax ID',
    outstandingBalanceLabel: 'Outstanding Balance',
    paymentInformationHeading: 'Payment Information',
    paymentMethodsLabel: 'Payment Methods',
    paymentMethodsPrefix: 'Methods:',
    bankAccountLabel: 'Bank Account',
    bankAccountPrefix: 'Bank:',
    girocodeLabel: 'Scan to pay with your banking app',
    paypalLabel: 'Scan to pay with PayPal',
    paymentTermsLabel: 'Payment Terms',
    notesHeading: 'Notes',
    thankYouNote: 'Thank you for your business!',
    creditNoteTitle: 'Credit Note',
    creditNoteNumberLabel: 'Credit Note Number',
    creditNoteNumberShortLabel: 'Credit Note #',
    creditNoteDateLabel: 'Credit Note Date',
    creditNoteItemsHeading: 'Credit Note Details',
    creditNoteSummaryHeading: 'Credit Note Summary',
    creditNoteReferenceLabel: 'Credit note for invoice',
    quoteTitle: 'Quote',
    quoteNumberLabel: 'Quote Number',
    quoteNumberShortLabel: 'Quote #',
    quoteDateLabel: 'Quote Date',
    quoteValidUntilLabel: 'Valid Until',
    quoteItemsHeading: 'Quote Details',
    quoteSummaryHeading: 'Quote Summary',
    quoteBillToHeading: 'Prepared For'
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/** Escaped wie der Server und wandelt Zeilenumbrüche in <br> (für {{{...}}}-Felder). */
function addressToHtml(value?: string | null): string | undefined {
  if (!value) return undefined
  return escapeHtml(value).replace(/\n/g, '<br>')
}

function joinPostalCity(postal?: string, city?: string): string | undefined {
  const value = [postal, city].filter((p) => p && String(p).trim().length > 0).join(' ').trim()
  return value || undefined
}

/** Baut den flachen Template-Kontext, den der Server-Preview-Endpoint erwartet. */
function buildTemplateData(inv: PreviewInvoice, locale: 'de' | 'en'): Record<string, unknown> {
  const settings = inv.company ?? {}
  const currency = inv.currency || settings.currency || 'EUR'
  const totals = computePreviewTotals(inv)
  const money = (value: number): string => formatMoney(value, currency)
  const labels = INVOICE_TEMPLATE_LABELS[locale]
  const taxAmount = totals.taxAmount
  const taxableBase = Math.max(0, totals.subtotal - totals.discountAmount)
  const hasItemUnits = inv.items.some((it) => (it.unit ?? '').trim().length > 0)

  return {
    // Company
    companyName: settings.companyName || 'Your Company',
    companyAddress: addressToHtml(settings.companyAddress) ?? '',
    companyCity: settings.companyCity || undefined,
    companyPostalCode: settings.companyPostalCode || undefined,
    companyPostalCity: joinPostalCity(settings.companyPostalCode, settings.companyCity),
    companyEmail: settings.companyEmail || '',
    companyPhone: settings.companyPhone || '',
    companyTaxId: settings.companyTaxId || '',

    // Invoice
    invoiceNumber: inv.invoiceNumber || '',
    issueDate: inv.issueDate ? formatDate(inv.issueDate, settings.dateFormat) : undefined,
    dueDate: inv.dueDate ? formatDate(inv.dueDate, settings.dateFormat) : undefined,
    currency,
    status: 'draft',

    // Customer
    customerName: inv.customer?.name || '',
    customerContactName: inv.customer?.contactName,
    customerEmail: inv.customer?.email,
    customerPhone: inv.customer?.phone,
    customerAddress: addressToHtml(inv.customer?.address),
    customerCity: inv.customer?.city,
    customerPostalCode: inv.customer?.postalCode,
    customerRegion: inv.customer?.region,
    customerCountryCode: inv.customer?.countryCode,
    customerPostalCity: joinPostalCity(inv.customer?.postalCode, inv.customer?.city),
    customerTaxId: inv.customer?.taxId,

    // Items
    items: inv.items.map((it) => ({
      description: it.description,
      quantity: it.quantity,
      unit: (it.unit ?? '').trim() || undefined,
      unitPrice: money(it.unitPrice),
      lineTotal: money(it.quantity * it.unitPrice),
      notes: undefined
    })),
    hasItemUnits,

    // Totals
    subtotal: money(totals.subtotal),
    discountAmount: totals.discountAmount > 0 ? money(totals.discountAmount) : undefined,
    discountPercentage: inv.discountPercentage || undefined,
    taxRate: inv.taxRate || undefined,
    taxAmount: taxAmount !== 0 ? money(taxAmount) : undefined,
    total: money(totals.total),
    taxSummary:
      taxAmount !== 0
        ? [
            {
              label: `${labels.taxLabel} ${inv.taxRate || 0}%`,
              percent: inv.taxRate || 0,
              taxable: money(taxableBase),
              amount: money(taxAmount)
            }
          ]
        : undefined,
    hasTaxSummary: taxAmount !== 0,
    netSubtotal: money(taxableBase),

    // Flags
    hasDiscount: totals.discountAmount > 0,
    hasTax: taxAmount !== 0,

    // Payment
    paymentTerms: inv.paymentTerms || settings.paymentTerms || undefined,
    paymentMethods: settings.paymentMethods || undefined,
    bankAccount: settings.bankAccount || undefined,

    // Notes
    notes: inv.notes || settings.defaultNotes || undefined,

    // i18n / appearance
    locale,
    labels,
    highlightColor: settings.highlight || undefined,
    logoUrl: settings.logo || undefined
  }
}

/**
 * A4-Seitenrahmen (210:297). Skaliert einen Inhalt fester Design-Breite (794px)
 * auf die verfügbare Spaltenbreite und scrollt bei zu hohem Inhalt INNERHALB
 * der Seite (keine echte Mehrseiten-Paginierung).
 */
function A4Preview({
  autoHeight = false,
  children
}: {
  autoHeight?: boolean
  children: React.ReactNode
}): React.JSX.Element {
  const frameRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const [frameWidth, setFrameWidth] = useState(0)
  const [contentHeight, setContentHeight] = useState(DESIGN_HEIGHT)

  useEffect(() => {
    const el = frameRef.current
    if (!el) return
    const measure = (): void => setFrameWidth(el.clientWidth)
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    measure()
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    if (!autoHeight) {
      setContentHeight(DESIGN_HEIGHT)
      return
    }
    const el = contentRef.current
    if (!el) return
    const measure = (): void =>
      setContentHeight(Math.max(DESIGN_HEIGHT, el.scrollHeight || DESIGN_HEIGHT))
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    measure()
    return () => ro.disconnect()
  }, [autoHeight])

  const scale = frameWidth > 0 ? frameWidth / DESIGN_WIDTH : 0

  return (
    <div
      className="relative w-full overflow-hidden rounded-lg border bg-white text-foreground shadow-sm"
      style={{ aspectRatio: '210 / 297' }}
    >
      <div ref={frameRef} className="absolute inset-0 overflow-y-auto overflow-x-hidden">
        <div style={{ height: contentHeight * scale }}>
          <div
            style={{
              width: DESIGN_WIDTH,
              height: contentHeight,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              pointerEvents: 'none'
            }}
          >
            <div
              ref={contentRef}
              style={autoHeight ? { width: DESIGN_WIDTH } : { width: DESIGN_WIDTH, height: DESIGN_HEIGHT }}
            >
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export function InvoicePreviewPanel({
  invoice
}: {
  invoice: PreviewInvoice
}): React.JSX.Element {
  const { t, language } = useTranslation()
  const locale: 'de' | 'en' = language === 'en' ? 'en' : 'de'
  const templateId = invoice.company?.templateId

  const [html, setHtml] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const generationRef = useRef(0)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!templateId) {
      generationRef.current++
      abortRef.current?.abort()
      abortRef.current = null
      setHtml(null)
      setError(null)
      setLoading(false)
      return
    }

    const generation = ++generationRef.current
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)

    const timer = window.setTimeout(() => {
      api
        .post<string>(`/templates/${templateId}/preview`, buildTemplateData(invoice, locale), {
          responseType: 'text',
          headers: { Accept: 'text/html' },
          signal: controller.signal,
          transformResponse: [(d: string) => d]
        })
        .then((res) => {
          if (generation !== generationRef.current) return
          setHtml(typeof res.data === 'string' ? res.data : String(res.data))
          setError(null)
        })
        .catch((err: unknown) => {
          if (generation !== generationRef.current || controller.signal.aborted) return
          // Fallback: lokale Nachbildung anzeigen statt Fehlerzustand.
          setHtml(null)
          setError(apiErrorMessage(err))
        })
        .finally(() => {
          if (generation === generationRef.current) setLoading(false)
        })
    }, PREVIEW_DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [invoice, templateId, locale])

  const usingFallback = !html

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2 px-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {t.web.form.livePreview}
        </p>
        {loading && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />}
      </div>

      {!loading && usingFallback && (
        <p className="px-1 text-xs text-muted-foreground" title={error ?? undefined}>
          {t.web.form.livePreviewFallback}
        </p>
      )}

      <A4Preview autoHeight={usingFallback}>
        {html ? (
          <iframe
            title={t.web.form.livePreview}
            srcDoc={html}
            sandbox=""
            className="border-0 bg-white"
            style={{ width: DESIGN_WIDTH, height: DESIGN_HEIGHT }}
          />
        ) : (
          <InvoicePreviewContent invoice={invoice} />
        )}
      </A4Preview>
    </div>
  )
}
