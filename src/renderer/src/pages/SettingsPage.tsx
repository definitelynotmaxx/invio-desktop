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

function ConnectionStatus(): React.JSX.Element {
  const config = useConfigStore((s) => s.config)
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
          <span className="text-muted-foreground">Benutzer: </span>
          <span className="font-medium">{config?.username || '—'}</span>
        </p>
        <p className="text-sm">
          <span className="text-muted-foreground">Passwort: </span>
          <span className="font-medium">{config?.hasPassword ? 'gespeichert' : 'nicht gespeichert'}</span>
          {config?.encryptionAvailable === false && (
            <span className="ml-2 text-xs text-amber-600">(ohne Verschlüsselung)</span>
          )}
        </p>
      </div>
      <div className="flex flex-col items-end gap-2">
        <Button variant="outline" size="sm" onClick={test} disabled={state === 'testing'}>
          {state === 'testing' && <Loader2 className="h-4 w-4 animate-spin" />}
          Verbindung testen
        </Button>
        {state === 'success' && (
          <span className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" /> Verbunden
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
      setMessage('Bitte einen SMTP-Server (Host) angeben.')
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
      setMessage('SMTP-Einstellungen gespeichert.')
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
      setMessage('Bitte zuerst eine gültige Absender-Adresse eintragen und speichern.')
      return
    }
    setTesting(true)
    setStatus('idle')
    setMessage(null)
    try {
      await window.api.mail.sendTest(from.trim())
      setStatus('success')
      setMessage(`Test-E-Mail an ${from.trim()} gesendet.`)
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
            <Label htmlFor="smtp-host">SMTP-Server (Host)</Label>
            <Input
              id="smtp-host"
              value={host}
              onChange={(e) => setHost(e.target.value)}
              placeholder="z.B. smtp.example.com"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="smtp-port">Port</Label>
            <Input
              id="smtp-port"
              type="number"
              value={port}
              onChange={(e) => setPort(e.target.value)}
              placeholder="587"
            />
            <p className="text-xs text-muted-foreground">
              Port 465 = SSL/TLS direkt · Port 587/25 = STARTTLS (Standard)
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="smtp-user">Benutzername</Label>
            <Input
              id="smtp-user"
              value={user}
              onChange={(e) => setUser(e.target.value)}
              placeholder="Optional, falls erforderlich"
              autoComplete="off"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="smtp-password">
              Passwort {hasPassword && <span className="text-muted-foreground">(gespeichert)</span>}
            </Label>
            <Input
              id="smtp-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={hasPassword ? 'Leer lassen, um zu behalten' : 'Passwort'}
              autoComplete="new-password"
            />
          </div>
        </div>
        <div className="grid gap-2">
          <Label htmlFor="smtp-from">Absender-Adresse</Label>
          <Input
            id="smtp-from"
            type="email"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            placeholder="rechnung@example.com"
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
            Speichern
          </Button>
          <Button variant="outline" onClick={test} disabled={testing}>
            {testing && <Loader2 className="h-4 w-4 animate-spin" />}
            <Send className="h-4 w-4" />
            Test-E-Mail senden
          </Button>
        </div>
      </CardContent>
    </>
  )
}

function DefaultMessageCard(): React.JSX.Element {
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
      setInfo('Standard-Nachricht gespeichert.')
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
        placeholder="Standard-Nachricht für den Rechnungsversand…"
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
        Speichern
      </Button>
    </CardContent>
  )
}

export function SettingsPage(): React.JSX.Element {
  const config = useConfigStore((s) => s.config)
  const clear = useConfigStore((s) => s.clear)
  const [confirmClear, setConfirmClear] = useState(false)
  const [clearing, setClearing] = useState(false)
  const navigate = useNavigate()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Einstellungen</h1>
        <p className="text-sm text-muted-foreground">Verbindung zu Ihrer Invio-Instanz.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Aktuelle Verbindung</CardTitle>
          <CardDescription>
            Der Verbindungsstatus wird beim Start automatisch geprüft.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ConnectionStatus />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Zugangsdaten ändern</CardTitle>
          <CardDescription>
            Die neue URL und der neue Benutzer werden sofort übernommen.
          </CardDescription>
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
            <Mail className="h-4 w-4" /> E-Mail-Versand (SMTP)
          </CardTitle>
          <CardDescription>
            Hier legen Sie Ihren eigenen Mailserver fest. Rechnungen werden direkt von diesem
            Gerät per E-Mail verschickt – unabhängig von der Invio-Instanz.
          </CardDescription>
        </CardHeader>
        <MailSettingsCard />
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageSquareText className="h-4 w-4" /> Standard-Nachricht beim Rechnungsversand
          </CardTitle>
          <CardDescription>
            Diese Nachricht wird beim Versenden einer Rechnung als Standardtext vorbelegt und
            kann bei jedem Versand angepasst werden.
          </CardDescription>
        </CardHeader>
        <DefaultMessageCard />
      </Card>

      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle className="text-base text-destructive">Gefahrenzone</CardTitle>
          <CardDescription>
            Entfernt alle gespeicherten Verbindungsdaten von diesem Gerät.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            variant="destructive"
            onClick={() => setConfirmClear(true)}
            disabled={clearing}
          >
            <Trash2 className="h-4 w-4" />
            Verbindungsdaten entfernen
          </Button>
        </CardContent>
      </Card>

      <Separator />

      <p className="text-xs text-muted-foreground">
        Invio Desktop – Version 0.1.0. Dieses Gerät verbindet sich direkt mit Ihrer Invio-API.
      </p>

      <ConfirmDialog
        open={confirmClear}
        onOpenChange={setConfirmClear}
        title="Verbindungsdaten entfernen?"
        description="Die gespeicherte URL und die Zugangsdaten werden von diesem Gerät gelöscht. Sie können sich später erneut verbinden."
        confirmLabel="Entfernen"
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