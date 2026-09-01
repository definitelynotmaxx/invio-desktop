import { useEffect, useState } from 'react'
import { CheckCircle2, Loader2, Moon, Sun, Monitor, Save, XCircle, Globe } from 'lucide-react'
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
import { useTranslation, type Language } from '@/lib/i18n'

export function AccountPage(): React.JSX.Element {
  const config = useConfigStore((s) => s.config)
  const saveAccountSettings = useConfigStore((s) => s.saveAccountSettings)
  const { t, language, setLanguage } = useTranslation()

  const [accountName, setAccountName] = useState('')
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system')
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle')
  const [message, setMessage] = useState<string | null>(null)

  const themeOptions = [
    { value: 'light', label: t.common.light, icon: Sun },
    { value: 'dark', label: t.common.dark, icon: Moon },
    { value: 'system', label: t.common.system, icon: Monitor }
  ]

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
      await saveAccountSettings({ accountName, theme, language })
      setStatus('success')
      setMessage(t.account.saveSuccess)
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
        <h1 className="text-2xl font-semibold">{t.account.title}</h1>
        <p className="text-sm text-muted-foreground">{t.account.subtitle}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.account.accountInfo}</CardTitle>
          <CardDescription>
            {t.account.subtitle}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2">
            <Label htmlFor="account-name">{t.account.displayNameLabel}</Label>
            <Input
              id="account-name"
              value={accountName}
              onChange={(e) => setAccountName(e.target.value)}
              placeholder="e.g. My Business"
              disabled={!loaded}
            />
            <p className="text-xs text-muted-foreground">
              {t.setup.usernameLabel}: {config?.username ?? '—'}
            </p>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="account-language">{t.account.languageLabel}</Label>
            <Select
              value={language}
              onValueChange={(v) => void setLanguage(v as Language)}
              disabled={!loaded}
            >
              <SelectTrigger id="account-language" className="w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="de">
                  <span className="flex items-center gap-2">
                    <Globe className="h-4 w-4" /> 🇩🇪 {t.common.german}
                  </span>
                </SelectItem>
                <SelectItem value="en">
                  <span className="flex items-center gap-2">
                    <Globe className="h-4 w-4" /> 🇬🇧 {t.common.english}
                  </span>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="account-theme">{t.account.themeLabel}</Label>
            <Select
              value={theme}
              onValueChange={(v) => setTheme(v as 'light' | 'dark' | 'system')}
              disabled={!loaded}
            >
              <SelectTrigger id="account-theme" className="w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {themeOptions.map((o) => (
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
            {t.common.save}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}