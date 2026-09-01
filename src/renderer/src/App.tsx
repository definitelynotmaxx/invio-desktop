import { useEffect, useState } from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import { AppLayout } from '@/components/layout'
import { Loading } from '@/components/loading'
import { useConfigStore } from '@/store/configStore'
import { useAppTheme } from '@/lib/hooks'
import { ErrorBoundary } from '@/components/error-boundary'
import { ensureToken } from '@/api'
import { SetupPage } from '@/pages/SetupPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { InvoicesPage } from '@/pages/InvoicesPage'
import { InvoiceFormPage } from '@/pages/InvoiceFormPage'
import { CustomersPage } from '@/pages/CustomersPage'
import { CustomerDetailPage } from '@/pages/CustomerDetailPage'
import { FinancesPage } from '@/pages/FinancesPage'
import { PrintPage } from '@/pages/PrintPage'
import { AccountPage } from '@/pages/AccountPage'

export default function App(): React.JSX.Element {
  useAppTheme()
  const config = useConfigStore((s) => s.config)
  const loaded = useConfigStore((s) => s.loaded)
  const load = useConfigStore((s) => s.load)

  const [booting, setBooting] = useState(true)

  useEffect(() => {
    void load().then(() => setBooting(false))
  }, [load])

  useEffect(() => {
    if (!loaded || !config) return
    void ensureToken().catch(() => {
      /* Verbindungsstatus wird im Layout/Settings angezeigt */
    })
  }, [loaded, config])

  if (booting) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <Loading label="Invio Desktop wird gestartet…" />
      </div>
    )
  }

  if (!config) {
    return (
      <ErrorBoundary>
        <HashRouter>
          <Routes>
            <Route path="/setup" element={<SetupPage />} />
            <Route path="*" element={<Navigate to="/setup" replace />} />
          </Routes>
        </HashRouter>
        <Toaster />
      </ErrorBoundary>
    )
  }

  return (
    <ErrorBoundary>
      <HashRouter>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/invoices" element={<InvoicesPage />} />
            <Route path="/invoices/new" element={<InvoiceFormPage />} />
            <Route path="/invoices/:id/edit" element={<InvoiceFormPage />} />
            <Route path="/finances" element={<FinancesPage />} />
            <Route path="/customers" element={<CustomersPage />} />
            <Route path="/customers/:id" element={<CustomerDetailPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
          <Route path="/setup" element={<Navigate to="/" replace />} />
          <Route path="/print/:id" element={<PrintPage />} />
        </Routes>
      </HashRouter>
      <Toaster />
    </ErrorBoundary>
  )
}