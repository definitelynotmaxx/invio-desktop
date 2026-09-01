import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, Moon, Sun, Monitor, Save, XCircle } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useConfigStore } from '@/store/configStore'

const THEME_OPTIONS = [
  { value: 'light', label: 'Hell', icon: Sun },
  { value: 'dark', label: 'Dunkel', icon: Moon },
  { value: 'system', label: 'System (Automatisch)', icon: Monitor }
]

export function AccountPage(): React.JSX.Element {
  const config = useConfigStore((s) => s.config)
  const saveAccountSettings = useConfigStore((s) => s.saveAccountSettings)

  const [accountName, setAccountName] = useState('')
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system')
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    window.api.config
      .getAccountSettings()
      .then((s) => {
        if (cancelled) return
        setAccountName(s.accountName || s.username)
        setTheme(s.theme)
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
    setSaving(true)
    setStatus('idle')
    setMessage(null)
    try {
      await saveAccountSettings({ accountName, theme })
      setStatus('success')
      setMessage('Konto-Einstellungen gespeichert.')
    } catch (err) {
      setStatus('error')
      setMessage(err instanceof Error ? err.message : String(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Konto</h1>
        <p className="text-sm text-muted-foreground">Einstellungen für dieses Konto auf diesem Gerät.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Anzeige</CardTitle>
          <CardDescription>
            Der Anzeigename erscheint in der Seitenleiste. Das Theme gilt für diese App.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="account-name">Anzeigename</Label>
            <Input
              id="account-name"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="z.B. Mein Betrieb"
              disabled={!loaded}
            />
            <p className="text-xs text-muted-foreground">
              Anmeldename: {config?.username ?? '—'}
            </p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="account-theme">Farbthema</Label>
            <Select
              value={theme}
              onValueChange={(v) => setTheme(v as 'light' | 'dark' | 'system')}
              disabled={!loaded}
            >
              <SelectTrigger id="account-theme" className="w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {THEME_OPTIONS.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    <span className="flex items-center gap-2">
                      <o.icon className="h-4 w-4" />
                      {o.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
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
          <Button onClick={save} disabled={saving || !loaded}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            <Save className="h-4 w-4" />
            Speichern
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}