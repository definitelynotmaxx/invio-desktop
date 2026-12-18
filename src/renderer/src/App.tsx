import { useEffect, useState } from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { Toaster } from '@/components/ui/sonner'
import { AppLayout } from '@/components/layout'
import { Loading } from '@/components/loading'
import { useConfigStore } from '@/store/configStore'
import { useAuthStore } from '@/store/authStore'
import { useAppTheme } from '@/lib/hooks'
import { ErrorBoundary } from '@/components/error-boundary'
import { ensureToken } from '@/api'
import { refreshCurrentUser } from '@/store/session'
import {
  PluginErrorBoundary,
  PluginRuntimeProvider,
  usePluginRoutes
} from '@/plugins'
import { SetupPage } from '@/pages/SetupPage'
import { SettingsPage } from '@/pages/SettingsPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { InvoicesPage } from '@/pages/InvoicesPage'
import { InvoiceDetailPage } from '@/pages/InvoiceDetailPage'
import { QuotesPage } from '@/pages/QuotesPage'
import { InvoiceFormPage } from '@/pages/InvoiceFormPage'
import { ProductsPage } from '@/pages/ProductsPage'
import { TemplatesPage } from '@/pages/TemplatesPage'
import { CustomersPage } from '@/pages/CustomersPage'
import { CustomerDetailPage } from '@/pages/CustomerDetailPage'
import { FinancesPage } from '@/pages/FinancesPage'
import { PrintPage } from '@/pages/PrintPage'
import { AccountPage } from '@/pages/AccountPage'
import { UsersPage } from '@/pages/UsersPage'
import { UserFormPage } from '@/pages/UserFormPage'

function AppRoutes(): React.JSX.Element {
  const pluginRoutes = usePluginRoutes()

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/invoices" element={<InvoicesPage />} />
        <Route path="/invoices/new" element={<InvoiceFormPage />} />
        <Route path="/invoices/:id" element={<InvoiceDetailPage documentType="invoice" />} />
        <Route path="/invoices/:id/edit" element={<InvoiceFormPage />} />
        <Route path="/quotes" element={<QuotesPage />} />
        <Route path="/quotes/new" element={<InvoiceFormPage documentType="quote" />} />
        <Route path="/quotes/:id" element={<InvoiceDetailPage documentType="quote" />} />
        <Route path="/quotes/:id/edit" element={<InvoiceFormPage documentType="quote" />} />
        <Route path="/products" element={<ProductsPage />} />
        <Route path="/templates" element={<TemplatesPage />} />
        <Route path="/finances" element={<FinancesPage />} />
        <Route path="/customers" element={<CustomersPage />} />
        <Route path="/customers/:id" element={<CustomerDetailPage />} />
        <Route path="/users" element={<UsersPage />} />
        <Route path="/users/new" element={<UserFormPage />} />
        <Route path="/users/:id" element={<UserFormPage />} />
        <Route path="/account" element={<AccountPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        {pluginRoutes.map((route) => {
          const PluginPage = route.component
          return (
            <Route
              key={`${route.pluginId}:${route.path}`}
              path={route.path}
              element={
                <PluginErrorBoundary pluginId={route.pluginId} pluginName={route.pluginName}>
                  <PluginPage ctx={route.ctx} />
                </PluginErrorBoundary>
              }
            />
          )
        })}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
      <Route path="/setup" element={<Navigate to="/" replace />} />
      <Route path="/print/:id" element={<PrintPage />} />
    </Routes>
  )
}

export default function App(): React.JSX.Element {
  useAppTheme()
  const config = useConfigStore((s) => s.config)
  const loaded = useConfigStore((s) => s.loaded)
  const load = useConfigStore((s) => s.load)
  const authenticated = useAuthStore((s) => s.authenticated)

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

  useEffect(() => {
    if (!authenticated) return
    void refreshCurrentUser()
  }, [authenticated])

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
        <PluginRuntimeProvider>
          <AppRoutes />
        </PluginRuntimeProvider>
      </HashRouter>
      <Toaster />
    </ErrorBoundary>
  )
}
