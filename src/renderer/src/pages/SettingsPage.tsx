import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  Loader2,
  Mail,
  MessageSquareText,
  Plug,
  Save,
  Send,
  ShieldCheck,
  Trash2,
  XCircle
} from 'lucide-react'
import { toast } from 'sonner'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Checkbox } from '@/components/ui/checkbox'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useConfigStore } from '@/store/configStore'
import { useAuthStore, useCan } from '@/store/authStore'
import {
  apiErrorMessage,
  fetchSettings,
  fetchTemplates,
  fetchXmlProfiles,
  patchSettings,
  resetApiState,
  testPaypal,
  uploadLogo
} from '@/api'
import type { PaypalTestResult, SettingsMap, Template, XmlProfile } from '@/api/types'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Loading } from '@/components/loading'
import { ConnectionForm } from './SetupPage'
import { useTranslation } from '@/lib/i18n'
import { countryOptions } from '@/lib/countries'
import { base64ToArrayBuffer } from '@/lib/download'
import { useAsync } from '@/lib/hooks'
import {
  PluginSlot,
  setPluginDisabledByUser,
  useHasPluginSlot,
  usePluginStatuses
} from '@/plugins'

const MAX_LOGO_BYTES = 2 * 1024 * 1024

function ConnectionStatus(): React.JSX.Element {
  const config = useConfigStore((s) => s.config)
  const { t } = useTranslation()
  const [state, setState] = useState<'idle' | 'testing' | 'success' | 'error'>('idle')
  const [error, setError] = useState<string | null>(null)

  const test = async (): Promise<void> => {
    setState('testing')
    setError(null)
    try {
      resetApiState()
      const { autoLogin } = await import('@/api')
      await autoLogin()
      setState('success')
    } catch (err) {
      setState('error')
      setError(err instanceof Error ? err.message : String(err))
    }
  }

  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-sm">
          <span className="text-muted-foreground">URL: </span>
          <span className="font-medium">{config?.baseUrl || '—'}</span>
        </p>
        <p className="text-sm">
          <span className="text-muted-foreground">{t.setup.usernameLabel}: </span>
          <span className="font-medium">{config?.username || '—'}</span>
        </p>
        <p className="text-sm">
          <span className="text-muted-foreground">{t.setup.passwordLabel}: </span>
          <span className="font-medium">{config?.hasPassword ? t.status.sent : '—'}</span>
        </p>
      </div>
      <div className="flex flex-col items-end gap-2">
        <Button variant="outline" size="sm" onClick={test} disabled={state === 'testing'}>
          {state === 'testing' && <Loader2 className="h-4 w-4 animate-spin" />}
          {t.setup.submit}
        </Button>
        {state === 'success' && (
          <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" /> Connected
          </span>
        )}
        {state === 'error' && (
          <span className="flex items-center gap-1 text-xs text-destructive">
            <XCircle className="h-3.5 w-3.5" /> {error}
          </span>
        )}
      </div>
    </div>
  )
}

function MailSettingsCard(): React.JSX.Element {
  const { t } = useTranslation()
  const [host, setHost] = useState('')
  const [port, setPort] = useState('587')
  const [user, setUser] = useState('')
  const [from, setFrom] = useState('')
  const [password, setPassword] = useState('')
  const [hasPassword, setHasPassword] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testing, setTesting] = useState(false)
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    window.api.config
      .getMailSettings()
      .then((s) => {
        if (cancelled) return
        setHost(s.host)
        setPort(String(s.port))
        setUser(s.user)
        setFrom(s.from)
        setHasPassword(s.hasPassword)
        setLoaded(true)
      })
      .catch(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const save = async (): Promise<void> => {
    if (!host.trim()) {
      setStatus('error')
      setMessage(t.settings.smtpHost)
      return
    }
    setSaving(true)
    setStatus('idle')
    setMessage(null)
    try {
      const portNum = Number(port) || 587
      await window.api.config.saveMailSettings({
        host: host.trim(),
        port: portNum,
        secure: portNum === 465,
        user: user.trim(),
        from: from.trim(),
        password: password === '' ? undefined : password
      })
      setPassword('')
      const s = await window.api.config.getMailSettings()
      setHasPassword(s.hasPassword)
      setStatus('success')
      setMessage(t.settings.saveSuccess)
    } catch (err) {
      setStatus('error')
      setMessage(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  const test = async (): Promise<void> => {
    if (!from.trim() || !from.includes('@')) {
      setStatus('error')
      setMessage(t.settings.smtpFrom)
      return
    }
    setTesting(true)
    setStatus('idle')
    setMessage(null)
    try {
      await window.api.mail.sendTest(from.trim())
      setStatus('success')
      setMessage(`Test email sent to ${from.trim()}`)
    } catch (err) {
      setStatus('error')
      setMessage(err instanceof Error ? err.message : String(err))
    } finally {
      setTesting(false)
    }
  }

  if (!loaded) {
    return (
      <CardContent>
        <Loader2 className="h-4 w-4 animate-spin" />
      </CardContent>
    )
  }

  return (
    <CardContent className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="smtp-host">{t.settings.smtpHost}</Label>
          <Input
            id="smtp-host"
            value={host}
            onChange={(e) => setHost(e.target.value)}
            placeholder="e.g. smtp.example.com"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="smtp-port">{t.settings.smtpPort}</Label>
          <Input
            id="smtp-port"
            type="number"
            value={port}
            onChange={(e) => setPort(e.target.value)}
            placeholder="587"
          />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-2">
          <Label htmlFor="smtp-user">{t.settings.smtpUser}</Label>
          <Input
            id="smtp-user"
            value={user}
            onChange={(e) => setUser(e.target.value)}
            placeholder="Optional"
            autoComplete="off"
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="smtp-password">{t.settings.smtpPassword}</Label>
          <Input
            id="smtp-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={hasPassword ? '••••••••' : t.settings.smtpPassword}
            autoComplete="new-password"
          />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="smtp-from">{t.settings.smtpFrom}</Label>
        <Input
          id="smtp-from"
          type="email"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          placeholder="invoice@example.com"
        />
      </div>
      {status === 'success' && (
        <p className="flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4" /> {message}
        </p>
      )}
      {status === 'error' && (
        <p className="flex items-center gap-1.5 text-sm text-destructive">
          <XCircle className="h-4 w-4" /> {message}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={save} disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          <Save className="h-4 w-4" />
          {t.common.save}
        </Button>
        <Button variant="outline" onClick={test} disabled={testing}>
          {testing && <Loader2 className="h-4 w-4 animate-spin" />}
          <Send className="h-4 w-4" />
          {t.settings.testEmailButton}
        </Button>
      </div>
    </CardContent>
  )
}

function DefaultMessageCard(): React.JSX.Element {
  const { t } = useTranslation()
  const [message, setMessage] = useState('')
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [info, setInfo] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    window.api.config
      .getInvoiceEmailMessage()
      .then((m) => {
        if (!cancelled) {
          setMessage(m)
          setLoaded(true)
        }
      })
      .catch(() => {
        if (!cancelled) setLoaded(true)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const save = async (): Promise<void> => {
    setSaving(true)
    setStatus('idle')
    setInfo(null)
    try {
      await window.api.config.saveInvoiceEmailMessage(message)
      setStatus('success')
      setInfo(t.settings.saveSuccess)
    } catch (err) {
      setStatus('error')
      setInfo(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <CardContent className="space-y-4">
      <Textarea
        id="invoice-email-message"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        rows={8}
        placeholder={t.settings.invoiceMessageLabel}
        disabled={!loaded}
      />
      {status === 'success' && (
        <p className="flex items-center gap-1.5 text-sm text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4" /> {info}
        </p>
      )}
      {status === 'error' && (
        <p className="flex items-center gap-1.5 text-sm text-destructive">
          <XCircle className="h-4 w-4" /> {info}
        </p>
      )}
      <Button onClick={save} disabled={saving || !loaded}>
        {saving && <Loader2 className="h-4 w-4 animate-spin" />}
        <Save className="h-4 w-4" />
        {t.common.save}
      </Button>
    </CardContent>
  )
}

const EDITABLE_KEYS = [
  'companyName',
  'companyAddress',
  'companyCity',
  'companyPostalCode',
  'companyCountryCode',
  'companyEmail',
  'companyPhone',
  'companyTaxId',
  'highlight',
  'templateId',
  'locale',
  'invoiceFallbackLocale',
  'dateFormat',
  'numberFormat',
  'postalCityFormat',
  'currency',
  'taxLabel',
  'paymentMethods',
  'bankAccount',
  'paymentTerms',
  'paymentDueDays',
  'quoteValidityDays',
  'defaultNotes',
  'girocodeEnabled',
  'bankAccountHolder',
  'bankIban',
  'bankBic',
  'defaultTaxRate',
  'defaultTaxMode',
  'defaultPricesIncludeTax',
  'defaultRoundingMode',
  'invoiceNumberingEnabled',
  'invoiceNumberPattern',
  'invoiceNumberStart',
  'creditNoteNumbering',
  'creditNoteNumberPattern',
  'quoteNumberPattern',
  'xmlProfileId',
  'embedXmlInPdf',
  'embedXmlInHtml',
  'allowProtectedInvoiceChanges',
  'paypalInvoiceEnabled',
  'paypalClientId',
  'paypalMode',
  'paypalWebhookId'
] as const

function toForm(settings: SettingsMap): Record<string, string> {
  const form: Record<string, string> = {}
  for (const key of EDITABLE_KEYS) {
    const raw = settings[key]
    form[key] = raw === undefined || raw === null ? '' : String(raw)
  }
  return form
}

function Section({
  title,
  children
}: {
  title: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">{children}</CardContent>
    </Card>
  )
}

function ToggleRow({
  label,
  hint,
  checked,
  onCheckedChange
}: {
  label: string
  hint?: string
  checked: boolean
  onCheckedChange: (v: boolean) => void
}): React.JSX.Element {
  return (
    <div className="space-y-1">
      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={checked} onCheckedChange={(v) => onCheckedChange(v === true)} />
        {label}
      </label>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function ServerSettingsTab(): React.JSX.Element {
  const { t, language } = useTranslation()
  const { data, loading, error, reload } = useAsync<SettingsMap>(
    () =>
      fetchSettings().catch((err: unknown) => {
        throw new Error(apiErrorMessage(err))
      }),
    []
  )
  const templatesState = useAsync<Template[]>(
    () => fetchTemplates().catch(() => [] as Template[]),
    []
  )
  const profilesState = useAsync<XmlProfile[]>(
    () => fetchXmlProfiles().catch(() => [] as XmlProfile[]),
    []
  )

  const [form, setForm] = useState<Record<string, string>>({})
  const [baseline, setBaseline] = useState<Record<string, string>>({})
  const [logoDirty, setLogoDirty] = useState(false)
  const [paypalSecret, setPaypalSecret] = useState('')
  const [removePaypalSecret, setRemovePaypalSecret] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<PaypalTestResult | null>(null)

  useEffect(() => {
    if (!data) return
    const next = toForm(data)
    setForm(next)
    setBaseline(next)
    setLogoDirty(false)
    setPaypalSecret('')
    setRemovePaypalSecret(false)
  }, [data])

  const countries = useMemo(() => countryOptions(language), [language])

  const diff = useMemo(() => {
    const out: SettingsMap = {}
    for (const key of EDITABLE_KEYS) {
      if (form[key] !== undefined && form[key] !== baseline[key]) out[key] = form[key]
    }
    if (logoDirty && form.logo !== undefined) out.logo = form.logo
    return out
  }, [form, baseline, logoDirty])

  const dirty =
    Object.keys(diff).length > 0 || paypalSecret.trim().length > 0 || removePaypalSecret

  const set = (key: string, value: string): void =>
    setForm((f) => ({ ...f, [key]: value }))

  const bool = (key: string): boolean => form[key] === 'true'
  const setBool = (key: string, v: boolean): void => set(key, v ? 'true' : 'false')

  const uploadLogoFile = async (): Promise<void> => {
    try {
      const picked = await window.api.dialog.openFile({
        filters: [{ name: 'Image', extensions: ['png', 'jpg', 'jpeg', 'svg', 'webp'] }],
        maxSizeBytes: MAX_LOGO_BYTES
      })
      if (picked.canceled || !picked.base64 || !picked.name) return
      const buffer = base64ToArrayBuffer(picked.base64)
      const file = new File([buffer], picked.name, { type: 'image/png' })
      setUploading(true)
      const result = await uploadLogo(file)
      setForm((f) => ({ ...f, logo: result.logo }))
      setLogoDirty(true)
      toast.success(t.web.settingsServer.logoUploaded)
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setUploading(false)
    }
  }

  const save = async (): Promise<void> => {
    const payload: SettingsMap = { ...diff }
    if (removePaypalSecret) payload.paypalSecretClear = true
    else if (paypalSecret.trim()) payload.paypalSecret = paypalSecret.trim()
    if (Object.keys(payload).length === 0) {
      toast.info(t.web.settingsServer.noChanges)
      return
    }
    setSaving(true)
    try {
      await patchSettings(payload)
      toast.success(t.web.settingsServer.saved)
      setPaypalSecret('')
      setRemovePaypalSecret(false)
      reload()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const runPaypalTest = async (): Promise<void> => {
    setTesting(true)
    setTestResult(null)
    try {
      setTestResult(await testPaypal())
    } catch (err) {
      setTestResult({ ok: false, error: apiErrorMessage(err) })
    } finally {
      setTesting(false)
    }
  }

  if (loading) return <Loading label={t.web.settingsServer.reload} className="py-12" />
  if (error) {
    return (
      <div className="space-y-3 py-6">
        <p className="text-sm text-destructive">{error}</p>
        <Button variant="outline" size="sm" onClick={reload}>
          {t.web.settingsServer.reload}
        </Button>
      </div>
    )
  }

  const templates = templatesState.data ?? []
  const profiles = profilesState.data ?? []
  const paypalConfigured = data?.paypalConfigured === 'true'
  const paypalSecretSet = data?.paypalSecretSet === 'true'
  const webhookUrl = `${baseUrlSafe()}/api/v1/public/webhooks/paypal`

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t.web.settingsServer.serverTitle}</h2>
          <p className="text-sm text-muted-foreground">{t.web.settingsServer.serverSubtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          {dirty && (
            <span className="text-xs text-amber-600 dark:text-amber-400">
              {t.web.settingsServer.unsaved}
            </span>
          )}
          <Button variant="outline" size="sm" onClick={reload} disabled={saving}>
            {t.web.settingsServer.reload}
          </Button>
          <Button onClick={save} disabled={saving || !dirty}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <Save className="h-4 w-4" />
            {t.web.settingsServer.saveServer}
          </Button>
        </div>
      </div>

      <Section title={t.web.settingsServer.company}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="company-name">{t.web.settingsServer.companyName}</Label>
            <Input
              id="company-name"
              value={form.companyName ?? ''}
              onChange={(e) => set('companyName', e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="company-email">{t.web.settingsServer.companyEmail}</Label>
            <Input
              id="company-email"
              type="email"
              value={form.companyEmail ?? ''}
              onChange={(e) => set('companyEmail', e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="company-address">{t.web.settingsServer.companyAddress}</Label>
          <Input
            id="company-address"
            value={form.companyAddress ?? ''}
            onChange={(e) => set('companyAddress', e.target.value)}
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="grid gap-2">
            <Label htmlFor="company-postal">{t.web.settingsServer.companyPostalCode}</Label>
            <Input
              id="company-postal"
              value={form.companyPostalCode ?? ''}
              onChange={(e) => set('companyPostalCode', e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="company-city">{t.web.settingsServer.companyCity}</Label>
            <Input
              id="company-city"
              value={form.companyCity ?? ''}
              onChange={(e) => set('companyCity', e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="company-country">{t.web.settingsServer.companyCountryCode}</Label>
            <Select
              value={form.companyCountryCode ? form.companyCountryCode : '__none__'}
              onValueChange={(v) => set('companyCountryCode', v === '__none__' ? '' : v)}
            >
              <SelectTrigger id="company-country">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">{t.web.products.none}</SelectItem>
                {countries.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="company-phone">{t.web.settingsServer.companyPhone}</Label>
            <Input
              id="company-phone"
              value={form.companyPhone ?? ''}
              onChange={(e) => set('companyPhone', e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="company-taxid">{t.web.settingsServer.companyTaxId}</Label>
            <Input
              id="company-taxid"
              value={form.companyTaxId ?? ''}
              onChange={(e) => set('companyTaxId', e.target.value)}
            />
          </div>
        </div>
      </Section>

      <Section title={t.web.settingsServer.branding}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="branding-highlight">{t.web.settingsServer.highlight}</Label>
            <div className="flex items-center gap-2">
              <input
                id="branding-highlight"
                type="color"
                value={/^#[0-9a-fA-F]{6}$/.test(form.highlight ?? '') ? form.highlight : '#2563eb'}
                onChange={(e) => set('highlight', e.target.value)}
                className="h-9 w-12 cursor-pointer rounded-md border bg-background p-1"
              />
              <Input
                value={form.highlight ?? ''}
                onChange={(e) => set('highlight', e.target.value)}
                placeholder="#2563eb"
              />
            </div>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="branding-template">{t.web.settingsServer.defaultTemplate}</Label>
            <Select
              value={form.templateId ? form.templateId : '__default__'}
              onValueChange={(v) => set('templateId', v === '__default__' ? '' : v)}
            >
              <SelectTrigger id="branding-template">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__default__">{t.web.settingsServer.localeFollow}</SelectItem>
                {templates.map((tpl) => (
                  <SelectItem key={tpl.id} value={tpl.id}>
                    {tpl.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-2">
          <Label>{t.web.settingsServer.logo}</Label>
          <div className="flex items-center gap-3">
            {form.logo ? (
              <img
                src={form.logo}
                alt={t.web.settingsServer.logo}
                className="h-12 max-w-[160px] rounded-md border object-contain p-1"
              />
            ) : (
              <span className="text-xs text-muted-foreground">{t.web.products.none}</span>
            )}
            <Button variant="outline" size="sm" onClick={uploadLogoFile} disabled={uploading}>
              {uploading && <Loader2 className="h-4 w-4 animate-spin" />}
              {t.web.settingsServer.logoUpload}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{t.web.settingsServer.logoHint}</p>
        </div>
      </Section>

      <Section title={t.web.settingsServer.localization}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="locale">{t.web.settingsServer.locale}</Label>
            <Select value={form.locale || 'en'} onValueChange={(v) => set('locale', v)}>
              <SelectTrigger id="locale">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="de">{t.common.german}</SelectItem>
                <SelectItem value="en">{t.common.english}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="fallback-locale">{t.web.settingsServer.invoiceFallbackLocale}</Label>
            <Select
              value={form.invoiceFallbackLocale ? form.invoiceFallbackLocale : '__default__'}
              onValueChange={(v) => set('invoiceFallbackLocale', v === '__default__' ? '' : v)}
            >
              <SelectTrigger id="fallback-locale">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__default__">{t.web.settingsServer.localeFollow}</SelectItem>
                <SelectItem value="de">{t.common.german}</SelectItem>
                <SelectItem value="en">{t.common.english}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="grid gap-2">
            <Label htmlFor="date-format">{t.web.settingsServer.dateFormat}</Label>
            <Select
              value={form.dateFormat || 'YYYY-MM-DD'}
              onValueChange={(v) => set('dateFormat', v)}
            >
              <SelectTrigger id="date-format">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="YYYY-MM-DD">{t.web.settingsServer.dateFormatIso}</SelectItem>
                <SelectItem value="DD.MM.YYYY">{t.web.settingsServer.dateFormatGerman}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="number-format">{t.web.settingsServer.numberFormat}</Label>
            <Select
              value={form.numberFormat || 'comma'}
              onValueChange={(v) => set('numberFormat', v)}
            >
              <SelectTrigger id="number-format">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="comma">{t.web.settingsServer.numberComma}</SelectItem>
                <SelectItem value="period">{t.web.settingsServer.numberPeriod}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="postal-format">{t.web.settingsServer.postalCityFormat}</Label>
            <Select
              value={form.postalCityFormat || 'auto'}
              onValueChange={(v) => set('postalCityFormat', v)}
            >
              <SelectTrigger id="postal-format">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">{t.web.settingsServer.postalAuto}</SelectItem>
                <SelectItem value="postal-city">{t.web.settingsServer.postalPostalCity}</SelectItem>
                <SelectItem value="city-postal">{t.web.settingsServer.postalCityPostal}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="currency">{t.web.settingsServer.currency}</Label>
            <Input
              id="currency"
              value={form.currency ?? ''}
              onChange={(e) => set('currency', e.target.value.toUpperCase())}
              maxLength={3}
              placeholder="EUR"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="tax-label">{t.web.settingsServer.taxLabel}</Label>
            <Input
              id="tax-label"
              value={form.taxLabel ?? ''}
              onChange={(e) => set('taxLabel', e.target.value)}
            />
          </div>
        </div>
      </Section>

      <Section title={t.web.settingsServer.payments}>
        <div className="grid gap-2">
          <Label htmlFor="payment-methods">{t.web.settingsServer.paymentMethods}</Label>
          <Input
            id="payment-methods"
            value={form.paymentMethods ?? ''}
            onChange={(e) => set('paymentMethods', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">{t.web.settingsServer.paymentMethodsHint}</p>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="bank-account">{t.web.settingsServer.bankAccount}</Label>
          <Input
            id="bank-account"
            value={form.bankAccount ?? ''}
            onChange={(e) => set('bankAccount', e.target.value)}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="payment-terms">{t.web.settingsServer.paymentTerms}</Label>
          <Textarea
            id="payment-terms"
            value={form.paymentTerms ?? ''}
            onChange={(e) => set('paymentTerms', e.target.value)}
            rows={3}
          />
          <p className="text-xs text-muted-foreground">{t.web.settingsServer.paymentTermsHint}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="payment-due-days">{t.web.settingsServer.paymentDueDays}</Label>
            <Input
              id="payment-due-days"
              type="number"
              value={form.paymentDueDays ?? ''}
              onChange={(e) => set('paymentDueDays', e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="quote-validity-days">{t.web.settingsServer.quoteValidityDays}</Label>
            <Input
              id="quote-validity-days"
              type="number"
              value={form.quoteValidityDays ?? ''}
              onChange={(e) => set('quoteValidityDays', e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="default-notes">{t.web.settingsServer.defaultNotes}</Label>
          <Textarea
            id="default-notes"
            value={form.defaultNotes ?? ''}
            onChange={(e) => set('defaultNotes', e.target.value)}
            rows={3}
          />
        </div>
      </Section>

      <Section title={t.web.settingsServer.girocode}>
        <ToggleRow
          label={t.web.settingsServer.girocodeEnabled}
          checked={bool('girocodeEnabled')}
          onCheckedChange={(v) => setBool('girocodeEnabled', v)}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="grid gap-2">
            <Label htmlFor="bank-holder">{t.web.settingsServer.bankAccountHolder}</Label>
            <Input
              id="bank-holder"
              value={form.bankAccountHolder ?? ''}
              onChange={(e) => set('bankAccountHolder', e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="bank-iban">{t.web.settingsServer.bankIban}</Label>
            <Input
              id="bank-iban"
              value={form.bankIban ?? ''}
              onChange={(e) => set('bankIban', e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="bank-bic">{t.web.settingsServer.bankBic}</Label>
            <Input
              id="bank-bic"
              value={form.bankBic ?? ''}
              onChange={(e) => set('bankBic', e.target.value)}
            />
          </div>
        </div>
      </Section>

      <Section title={t.web.settingsServer.tax}>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="grid gap-2">
            <Label htmlFor="default-tax-rate">{t.web.settingsServer.defaultTaxRate}</Label>
            <Input
              id="default-tax-rate"
              type="number"
              value={form.defaultTaxRate ?? ''}
              onChange={(e) => set('defaultTaxRate', e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="default-tax-mode">{t.web.settingsServer.defaultTaxMode}</Label>
            <Select
              value={form.defaultTaxMode || 'invoice'}
              onValueChange={(v) => set('defaultTaxMode', v)}
            >
              <SelectTrigger id="default-tax-mode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="invoice">{t.web.settingsServer.modeInvoice}</SelectItem>
                <SelectItem value="line">{t.web.settingsServer.modeLine}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="default-rounding">{t.web.settingsServer.defaultRoundingMode}</Label>
            <Select
              value={form.defaultRoundingMode || 'line'}
              onValueChange={(v) => set('defaultRoundingMode', v)}
            >
              <SelectTrigger id="default-rounding">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="line">{t.web.settingsServer.roundingLine}</SelectItem>
                <SelectItem value="total">{t.web.settingsServer.roundingTotal}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <ToggleRow
          label={t.web.settingsServer.defaultPricesIncludeTax}
          checked={bool('defaultPricesIncludeTax')}
          onCheckedChange={(v) => setBool('defaultPricesIncludeTax', v)}
        />
      </Section>

      <Section title={t.web.settingsServer.numbering}>
        <ToggleRow
          label={t.web.settingsServer.invoiceNumberingEnabled}
          checked={bool('invoiceNumberingEnabled')}
          onCheckedChange={(v) => setBool('invoiceNumberingEnabled', v)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="invoice-number-pattern">{t.web.settingsServer.invoiceNumberPattern}</Label>
            <Input
              id="invoice-number-pattern"
              value={form.invoiceNumberPattern ?? ''}
              onChange={(e) => set('invoiceNumberPattern', e.target.value)}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="invoice-number-start">{t.web.settingsServer.invoiceNumberStart}</Label>
            <Input
              id="invoice-number-start"
              type="number"
              value={form.invoiceNumberStart ?? ''}
              onChange={(e) => set('invoiceNumberStart', e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="credit-note-numbering">{t.web.settingsServer.creditNoteNumbering}</Label>
            <Select
              value={form.creditNoteNumbering || 'shared'}
              onValueChange={(v) => set('creditNoteNumbering', v)}
            >
              <SelectTrigger id="credit-note-numbering">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="shared">{t.web.settingsServer.creditNoteShared}</SelectItem>
                <SelectItem value="separate">{t.web.settingsServer.creditNoteSeparate}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="credit-note-pattern">{t.web.settingsServer.creditNoteNumberPattern}</Label>
            <Input
              id="credit-note-pattern"
              value={form.creditNoteNumberPattern ?? ''}
              onChange={(e) => set('creditNoteNumberPattern', e.target.value)}
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="quote-number-pattern">{t.web.settingsServer.quoteNumberPattern}</Label>
          <Input
            id="quote-number-pattern"
            value={form.quoteNumberPattern ?? ''}
            onChange={(e) => set('quoteNumberPattern', e.target.value)}
          />
          <p className="text-xs text-muted-foreground">{t.web.settingsServer.patternHint}</p>
        </div>
      </Section>

      <Section title={t.web.settingsServer.xml}>
        <div className="grid gap-2">
          <Label htmlFor="xml-profile">{t.web.settingsServer.xmlProfileId}</Label>
          <Select
            value={form.xmlProfileId ? form.xmlProfileId : '__default__'}
            onValueChange={(v) => set('xmlProfileId', v === '__default__' ? '' : v)}
          >
            <SelectTrigger id="xml-profile">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__default__">{t.web.settingsServer.localeFollow}</SelectItem>
              {profiles.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                  {p.experimental ? ` (${t.web.products.builtin})` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {profiles.length === 0 && (
            <p className="text-xs text-muted-foreground">{t.web.settingsServer.noXmlProfiles}</p>
          )}
          <p className="text-xs text-muted-foreground">{t.web.settingsServer.xmlHint}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <ToggleRow
            label={t.web.settingsServer.embedXmlInPdf}
            checked={bool('embedXmlInPdf')}
            onCheckedChange={(v) => setBool('embedXmlInPdf', v)}
          />
          <ToggleRow
            label={t.web.settingsServer.embedXmlInHtml}
            checked={bool('embedXmlInHtml')}
            onCheckedChange={(v) => setBool('embedXmlInHtml', v)}
          />
        </div>
      </Section>

      <Section title={t.web.settingsServer.security}>
        <ToggleRow
          label={t.web.settingsServer.allowProtectedInvoiceChanges}
          hint={t.web.settingsServer.allowProtectedHint}
          checked={bool('allowProtectedInvoiceChanges')}
          onCheckedChange={(v) => setBool('allowProtectedInvoiceChanges', v)}
        />
      </Section>

      <Section title={t.web.settingsServer.paypal}>
        <ToggleRow
          label={t.web.settingsServer.paypalInvoiceEnabled}
          checked={bool('paypalInvoiceEnabled')}
          onCheckedChange={(v) => setBool('paypalInvoiceEnabled', v)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="paypal-client-id">{t.web.settingsServer.paypalClientId}</Label>
            <Input
              id="paypal-client-id"
              value={form.paypalClientId ?? ''}
              onChange={(e) => set('paypalClientId', e.target.value)}
              autoComplete="off"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="paypal-mode">{t.web.settingsServer.paypalMode}</Label>
            <Select
              value={form.paypalMode || 'sandbox'}
              onValueChange={(v) => set('paypalMode', v)}
            >
              <SelectTrigger id="paypal-mode">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="sandbox">{t.web.settingsServer.modeSandbox}</SelectItem>
                <SelectItem value="live">{t.web.settingsServer.modeLive}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="paypal-secret">{t.web.settingsServer.paypalSecret}</Label>
          <Input
            id="paypal-secret"
            type="password"
            value={paypalSecret}
            onChange={(e) => {
              setPaypalSecret(e.target.value)
              if (e.target.value) setRemovePaypalSecret(false)
            }}
            placeholder={paypalSecretSet ? '••••••••' : t.web.settingsServer.paypalSecret}
            autoComplete="new-password"
            disabled={removePaypalSecret}
          />
          {paypalSecretSet && (
            <p className="text-xs text-muted-foreground">{t.web.settingsServer.paypalSecretStored}</p>
          )}
          <p className="text-xs text-muted-foreground">{t.web.settingsServer.paypalSecretKeep}</p>
          {paypalSecretSet && (
            <label className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={removePaypalSecret}
                onCheckedChange={(v) => {
                  setRemovePaypalSecret(v === true)
                  if (v === true) setPaypalSecret('')
                }}
              />
              {t.web.settingsServer.paypalSecretRemove}
            </label>
          )}
        </div>
        <div className="grid gap-2">
          <Label htmlFor="paypal-webhook-id">{t.web.settingsServer.paypalWebhookId}</Label>
          <Input
            id="paypal-webhook-id"
            value={form.paypalWebhookId ?? ''}
            onChange={(e) => set('paypalWebhookId', e.target.value)}
          />
        </div>
        <div className="rounded-md border bg-muted/40 p-3 text-xs">
          <p className="font-medium">{t.web.settingsServer.paypalDerived}</p>
          <p className="mt-1">
            {t.web.settingsServer.paypalConfigured}:{' '}
            {paypalConfigured
              ? t.web.settingsServer.paypalConfigured
              : t.web.settingsServer.paypalNotConfigured}
          </p>
          <p>
            {t.web.settingsServer.paypalSource}:{' '}
            {data?.paypalConfigSource === 'env'
              ? t.web.settingsServer.paypalSourceEnv
              : t.web.settingsServer.paypalSourceSettings}
          </p>
          {data?.paypalActiveMode && (
            <p>
              {t.web.settingsServer.paypalActiveMode}: {data.paypalActiveMode}
            </p>
          )}
          <p className="mt-1 break-all">
            {t.web.settingsServer.paypalWebhook}: {webhookUrl}
          </p>
          <p className="mt-1 text-muted-foreground">{t.web.settingsServer.paypalWebhookHint}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" onClick={runPaypalTest} disabled={testing}>
            {testing && <Loader2 className="h-4 w-4 animate-spin" />}
            {testing ? t.web.settingsServer.paypalTesting : t.web.settingsServer.paypalTest}
          </Button>
          {testResult && (
            <span
              className={
                testResult.ok
                  ? 'flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400'
                  : 'flex items-center gap-1 text-xs text-destructive'
              }
            >
              {testResult.ok ? (
                <CheckCircle2 className="h-3.5 w-3.5" />
              ) : (
                <XCircle className="h-3.5 w-3.5" />
              )}
              {testResult.ok
                ? t.web.settingsServer.paypalTestOk
                : `${t.web.settingsServer.paypalTestFail} ${testResult.error ?? ''}`}
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">{t.web.settingsServer.paypalEnvHint}</p>
      </Section>
    </div>
  )
}

function baseUrlSafe(): string {
  return useConfigStore.getState().config?.baseUrl?.replace(/\/+$/, '') ?? ''
}

function PluginsTab(): React.JSX.Element {
  const { t } = useTranslation()
  const statuses = usePluginStatuses()
  const hasSettingsSections = useHasPluginSlot('settingsSections')

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-semibold">{t.web.plugins.title}</h2>
        <p className="text-sm text-muted-foreground">{t.web.plugins.subtitle}</p>
      </div>

      {statuses.length === 0 ? (
        <Card>
          <CardContent className="space-y-2 py-8 text-center">
            <Plug className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">{t.web.plugins.empty}</p>
            <p className="text-xs text-muted-foreground">{t.web.plugins.folderHint}</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {statuses.map((status) => {
            const manifest = status.record.manifest
            const invalid = Boolean(status.record.error)
            return (
              <Card key={status.record.id}>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <Plug className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="truncate">
                          {manifest?.name ?? status.record.folder}
                        </span>
                        {invalid ? (
                          <Badge variant="destructive">{t.web.plugins.invalid}</Badge>
                        ) : status.effectiveEnabled ? (
                          <Badge variant="success">{t.web.plugins.enabled}</Badge>
                        ) : (
                          <Badge variant="secondary">{t.web.plugins.disabled}</Badge>
                        )}
                        {status.blockedReason && (
                          <Badge variant="warning">{t.web.plugins.blocked}</Badge>
                        )}
                      </CardTitle>
                      {manifest?.description && (
                        <CardDescription className="mt-1">{manifest.description}</CardDescription>
                      )}
                    </div>
                    {!invalid && manifest && (
                      <Button
                        variant={status.userDisabled ? 'default' : 'outline'}
                        size="sm"
                        onClick={() => {
                          setPluginDisabledByUser(manifest.id, !status.userDisabled)
                          toast.success(
                            status.userDisabled
                              ? t.web.plugins.enabledToast
                              : t.web.plugins.disabledToast
                          )
                        }}
                      >
                        {status.userDisabled ? t.web.plugins.enable : t.web.plugins.disable}
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {manifest && (
                    <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
                      <span>
                        {t.web.plugins.version}: {manifest.version}
                      </span>
                      {manifest.author && (
                        <span>
                          {t.web.plugins.author}: {manifest.author}
                        </span>
                      )}
                      <span>
                        {t.web.plugins.apiVersion}: v{manifest.apiVersion ?? 1}
                      </span>
                      <span>
                        {t.web.plugins.permissions}:{' '}
                        {manifest.permissions && manifest.permissions.length > 0
                          ? manifest.permissions.join(', ')
                          : t.web.plugins.none}
                      </span>
                    </div>
                  )}
                  {status.record.error && (
                    <p className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {status.record.error}
                    </p>
                  )}
                  {status.blockedReason && (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      {status.blockedReason}
                    </p>
                  )}
                  {status.runtimeError && (
                    <p className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
                      <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      {t.web.plugins.runtimeError}: {status.runtimeError}
                    </p>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      {hasSettingsSections && (
        <>
          <Separator />
          <PluginSlot name="settingsSections" props={{}} />
        </>
      )}
    </div>
  )
}

export function SettingsPage(): React.JSX.Element {
  const config = useConfigStore((s) => s.config)
  const clear = useConfigStore((s) => s.clear)
  const user = useAuthStore((s) => s.user)
  const can = useCan()
  const { t } = useTranslation()
  const [confirmClear, setConfirmClear] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [tab, setTab] = useState('desktop')
  const navigate = useNavigate()

  const canServer = can('settings', 'update')
  const showServer = canServer || Boolean(user?.isAdmin)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{t.settings.title}</h1>
        <p className="text-sm text-muted-foreground">{t.settings.subtitle}</p>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="desktop">{t.web.settingsServer.tabDesktop}</TabsTrigger>
          {showServer && (
            <TabsTrigger value="server">{t.web.settingsServer.tabServer}</TabsTrigger>
          )}
          <TabsTrigger value="plugins">{t.web.settingsServer.tabPlugins}</TabsTrigger>
        </TabsList>

        <TabsContent value="desktop" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t.settings.serverConnection}</CardTitle>
              <CardDescription>{t.settings.reconnectText}</CardDescription>
            </CardHeader>
            <CardContent>
              <ConnectionStatus />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t.settings.serverConnection}</CardTitle>
            </CardHeader>
            <CardContent>
              <ConnectionForm
                initialConfig={config}
                onConnected={() => navigate('/')}
                onCancel={() => navigate('/')}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Mail className="h-4 w-4" /> {t.settings.smtpServer}
              </CardTitle>
            </CardHeader>
            <MailSettingsCard />
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <MessageSquareText className="h-4 w-4" /> {t.settings.invoiceMessageLabel}
              </CardTitle>
            </CardHeader>
            <DefaultMessageCard />
          </Card>

          <Card className="border-destructive/30">
            <CardHeader>
              <CardTitle className="text-base text-destructive">
                {t.account.disconnectButton}
              </CardTitle>
              <CardDescription>{t.account.disconnectConfirmDesc}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                variant="destructive"
                onClick={() => setConfirmClear(true)}
                disabled={clearing}
              >
                <Trash2 className="h-4 w-4" />
                {t.account.disconnectButton}
              </Button>
            </CardContent>
          </Card>

          <Separator />

          <p className="text-xs text-muted-foreground">Invio Desktop – Version 0.1.0</p>
        </TabsContent>

        {showServer && (
          <TabsContent value="server">
            {canServer ? (
              <ServerSettingsTab />
            ) : (
              <Card>
                <CardContent className="flex flex-col items-center gap-2 py-10 text-center">
                  <ShieldCheck className="h-8 w-8 text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    {t.web.settingsServer.noPermission}
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        )}

        <TabsContent value="plugins">
          <PluginsTab />
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title={t.account.disconnectConfirmTitle}
        description={t.account.disconnectConfirmDesc}
        confirmLabel={t.common.delete}
        loading={clearing}
        onConfirm={async () => {
          setClearing(true)
          await clear()
          resetApiState()
          setClearing(false)
          navigate('/setup')
        }}
      />
    </div>
  )
}
