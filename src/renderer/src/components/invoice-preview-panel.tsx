import { InvoicePreviewContent, type PreviewInvoice } from '@/components/invoice-preview'
import { useTranslation } from '@/lib/i18n'

/**
 * Live-Vorschau-Panel für das Rechnungs-/Angebotsformular (ab Breakpoint xl).
 *
 * Dies ist der EINZIGE Ort, an dem die Render-Quelle der Live-Vorschau liegt.
 * Aktuell (Variante A) rendern wir reines Client-Markup aus dem Formular-State.
 *
 * TODO(live-preview-v2): sobald Server-Preview-Datenformat bekannt ist, hier auf
 * previewTemplate() umstellen (vom Server geholtes HTML in Container/iframe),
 * ohne dass sich an invoice-form.tsx sonst etwas ändern muss.
 */
export function InvoicePreviewPanel({
  invoice
}: {
  invoice: PreviewInvoice
}): React.JSX.Element {
  const { t } = useTranslation()

  return (
    <div className="space-y-3">
      <p className="px-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {t.web.form.livePreview}
      </p>
      {/* Weißer "Papier"-Hintergrund, damit die Vorschau wie ein Blatt wirkt. */}
      <div className="overflow-hidden rounded-lg border bg-white text-foreground shadow-sm">
        <InvoicePreviewContent invoice={invoice} />
      </div>
    </div>
  )
}
