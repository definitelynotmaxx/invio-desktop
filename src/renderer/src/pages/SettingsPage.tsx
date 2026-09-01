import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  Loader2,
  Mail,
  MessageSquareText,
  Save,
  Send,
  Trash2,
  XCircle
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { useConfigStore } from '@/store/configStore'
import { resetApiState } from '@/api'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { ConnectionForm } from './SetupPage'
import { useTranslation } from '@/lib/i18n'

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
    <>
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
            <Label htmlFor="smtp-password">
              {t.settings.smtpPassword}
            </Label>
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
    </>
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

export function SettingsPage(): React.JSX.Element {
  const config = useConfigStore((s) => s.config)
  const clear = useConfigStore((s) => s.clear)
  const { t } = useTranslation()
  const [confirmClear, setConfirmClear] = useState(false)
  const [clearing, setClearing] = useState(false)
  const navigate = useNavigate()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{t.settings.title}</h1>
        <p className="text-sm text-muted-foreground">{t.settings.subtitle}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.settings.serverConnection}</CardTitle>
          <CardDescription>
            {t.settings.reconnectText}
          </CardDescription>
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
          <CardTitle className="text-base text-destructive">{t.account.disconnectButton}</CardTitle>
          <CardDescription>
            {t.account.disconnectConfirmDesc}
          </CardDescription>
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

      <p className="text-xs text-muted-foreground">
        Invio Desktop – Version 0.1.0
      </p>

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