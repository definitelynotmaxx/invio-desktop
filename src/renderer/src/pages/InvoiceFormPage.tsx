import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { InvoiceForm } from '@/components/invoice-form'
import { documentTypeOf } from '@/lib/documents'
import type { InvoiceWithDetails } from '@/api/types'

export function InvoiceFormPage({
  documentType = 'invoice'
}: {
  documentType?: 'invoice' | 'quote'
}): React.JSX.Element {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const isEdit = Boolean(id)

  return (
    <InvoiceForm
      key={`${documentType}:${id ?? 'new'}`}
      mode={isEdit ? 'edit' : 'create'}
      invoiceId={id}
      documentType={documentType}
      initialCustomerId={searchParams.get('customer') ?? undefined}
      onDone={(saved: InvoiceWithDetails) => {
        const type = documentTypeOf(saved)
        const basePath = type === 'quote' ? '/quotes' : '/invoices'
        navigate(`${basePath}/${saved.id}`)
      }}
      onCancel={() => navigate(documentType === 'quote' ? '/quotes' : '/invoices')}
    />
  )
}
