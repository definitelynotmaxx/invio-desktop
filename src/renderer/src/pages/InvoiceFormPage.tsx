import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { InvoiceForm } from '@/components/invoice-form'

export function InvoiceFormPage(): React.JSX.Element {
  const { id } = useParams<{ id: string }>()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const isEdit = Boolean(id)

  return (
    <InvoiceForm
      key={id ?? 'new'}
      mode={isEdit ? 'edit' : 'create'}
      invoiceId={id}
      initialCustomerId={searchParams.get('customer') ?? undefined}
      onDone={() => navigate('/invoices')}
      onCancel={() => navigate('/invoices')}
    />
  )
}