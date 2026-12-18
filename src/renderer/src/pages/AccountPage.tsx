import { useEffect, useState } from 'react'
import {
  CheckCircle2,
  Copy,
  Globe,
  Loader2,
  Monitor,
  Moon,
  Save,
  ShieldCheck,
  Sun,
  XCircle
} from 'lucide-react'
import { toast } from 'sonner'
import qrcode from 'qrcode-generator'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useConfigStore } from '@/store/configStore'
import { useAuthStore } from '@/store/authStore'
import {
  apiErrorMessage,
  disableTwoFactor,
  setupTwoFactor,
  verifyTwoFactorSetup
} from '@/api'
import { refreshCurrentUser } from '@/store/session'
import { copyText } from '@/lib/download'
import { useTranslation, type Language } from '@/lib/i18n'

function isUnavailableError(err: unknown): boolean {
  const status = (err as { response?: { status?: number } })?.response?.status
  return status === 403 || status === 404
}

function extractSecret(otpAuthUrl: string): string {
  const match = /[?&]secret=([^&]+)/i.exec(otpAuthUrl)
  if (!match) return ''
  try {
    return decodeURIComponent(match[1])
  } catch {
    return match[1]
  }
}

function ServerAccountCard(): React.JSX.Element {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)
  const userLoaded = useAuthStore((s) => s.userLoaded)

  useEffect(() => {
    void refreshCurrentUser()
  }, [])

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="h-4 w-4" /> {t.web.accountExtra.serverAccount}
        </CardTitle>
        <CardDescription>{t.account.subtitle}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {!userLoaded ? (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            {t.web.accountExtra.loadingAccount}
          </p>
        ) : !user ? (
          <p className="text-muted-foreground">{t.web.accountExtra.legacyServer}</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <p className="text-xs text-muted-foreground">{t.web.accountExtra.username}</p>
              <p className="font-medium">{user.username}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t.web.accountExtra.displayName}</p>
              <p className="font-medium">{user.displayName || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t.web.accountExtra.email}</p>
              <p className="font-medium">{user.email || '—'}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t.web.accountExtra.role}</p>
              <p className="font-medium">
                {user.isAdmin ? t.web.accountExtra.roleAdmin : t.web.accountExtra.roleUser}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t.web.accountExtra.active}</p>
              <Badge variant={user.isActive ? 'success' : 'secondary'}>
                {user.isActive ? t.web.users.active : t.web.users.inactive}
              </Badge>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t.web.accountExtra.permissionsCount}</p>
              <p className="font-medium">
                {user.isAdmin ? '∞' : (user.permissions?.length ?? 0)}
              </p>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function TwoFactorCard(): React.JSX.Element {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)

  const [setupOpen, setSetupOpen] = useState(false)
  const [setupData, setSetupData] = useState<{ otpAuthUrl: string; qr: string } | null>(null)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)
  const [unavailable, setUnavailable] = useState(false)

  const [disableOpen, setDisableOpen] = useState(false)
  const [disableToken, setDisableToken] = useState('')
  const [disabling, setDisabling] = useState(false)

  const startSetup = async (): Promise<void> => {
    setBusy(true)
    setRecoveryCodes(null)
    setCode('')
    try {
      const data = await setupTwoFactor()
      const qr = qrcode(0, 'M')
      qr.addData(data.otpAuthUrl)
      qr.make()
      setSetupData({ otpAuthUrl: data.otpAuthUrl, qr: qr.createSvgTag({ cellSize: 4, margin: 4 }) })
      setSetupOpen(true)
      setUnavailable(false)
    } catch (err) {
      if (isUnavailableError(err)) setUnavailable(true)
      else toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const verify = async (): Promise<void> => {
    if (!code.trim()) return
    setBusy(true)
    try {
      const result = await verifyTwoFactorSetup(code.trim())
      setRecoveryCodes(result.recoveryCodes)
      toast.success(t.web.accountExtra.twoFactorEnabledSuccess)
      await refreshCurrentUser()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const confirmDisable = async (): Promise<void> => {
    if (!disableToken.trim()) return
    setDisabling(true)
    try {
      await disableTwoFactor(disableToken.trim())
      toast.success(t.web.accountExtra.twoFactorDisabledSuccess)
      setDisableOpen(false)
      setDisableToken('')
      await refreshCurrentUser()
    } catch (err) {
      toast.error(apiErrorMessage(err))
    } finally {
      setDisabling(false)
    }
  }

  const copyCodes = async (): Promise<void> => {
    if (!recoveryCodes) return
    const ok = await copyText(recoveryCodes.join('\n'))
    if (ok) toast.success(t.web.accountExtra.copied)
  }

  const enabled = user?.twoFactorEnabled === true

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <ShieldCheck className="h-4 w-4" /> {t.web.accountExtra.twoFactorTitle}
          {user && (
            <Badge variant={enabled ? 'success' : 'secondary'}>
              {enabled
                ? t.web.accountExtra.twoFactorEnabled
                : t.web.accountExtra.twoFactorDisabled}
            </Badge>
          )}
        </CardTitle>
        <CardDescription>{t.web.accountExtra.twoFactorDesc}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {unavailable ? (
          <p className="text-sm text-muted-foreground">{t.web.accountExtra.twoFactorUnavailable}</p>
        ) : !user ? (
          <p className="text-sm text-muted-foreground">{t.web.accountExtra.legacyServer}</p>
        ) : enabled ? (
          <Button variant="destructive" onClick={() => setDisableOpen(true)}>
            {t.web.accountExtra.twoFactorDisable}
          </Button>
        ) : (
          <Button onClick={() => void startSetup()} disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {t.web.accountExtra.twoFactorEnable}
          </Button>
        )}
      </CardContent>

      <Dialog
        open={setupOpen}
        onOpenChange={(v) => {
          if (busy) return
          setSetupOpen(v)
          if (!v) setSetupData(null)
        }}
      >
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t.web.accountExtra.twoFactorSetupTitle}</DialogTitle>
            <DialogDescription>{t.web.accountExtra.twoFactorScanHint}</DialogDescription>
          </DialogHeader>

          {recoveryCodes ? (
            <div className="space-y-3">
              <p className="text-sm font-medium">{t.web.accountExtra.twoFactorRecoveryTitle}</p>
              <p className="text-xs text-muted-foreground">
                {t.web.accountExtra.twoFactorRecoveryHint}
              </p>
              <div className="grid grid-cols-2 gap-2 rounded-md border bg-muted/40 p-3 font-mono text-sm">
                {recoveryCodes.map((rc) => (
                  <span key={rc}>{rc}</span>
                ))}
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => void copyCodes()}>
                  <Copy className="h-3.5 w-3.5" /> {t.web.accountExtra.copySecret}
                </Button>
              </div>
            </div>
          ) : (
            setupData && (
              <div className="space-y-4">
                <div
                  className="mx-auto w-fit rounded-md border bg-white p-3"
                  // eslint-disable-next-line react/no-danger
                  dangerouslySetInnerHTML={{ __html: setupData.qr }}
                />
                <div className="grid gap-2">
                  <Label>{t.web.accountExtra.twoFactorSecret}</Label>
                  <div className="flex gap-2">
                    <Input readOnly value={extractSecret(setupData.otpAuthUrl)} />
                    <Button
                      variant="outline"
                      onClick={async () => {
                        const ok = await copyText(extractSecret(setupData.otpAuthUrl))
                        if (ok) toast.success(t.web.accountExtra.copied)
                      }}
                    >
                      <Copy className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="totp-code">{t.web.accountExtra.twoFactorCodeLabel}</Label>
                  <Input
                    id="totp-code"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                  />
                </div>
              </div>
            )
          )}

          <DialogFooter>
            {recoveryCodes ? (
              <Button onClick={() => setSetupOpen(false)}>{t.web.accountExtra.twoFactorDone}</Button>
            ) : (
              <>
                <Button variant="outline" onClick={() => setSetupOpen(false)} disabled={busy}>
                  {t.common.cancel}
                </Button>
                <Button onClick={() => void verify()} disabled={busy || !code.trim()}>
                  {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                  {t.web.accountExtra.twoFactorVerify}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={disableOpen} onOpenChange={(v) => !disabling && setDisableOpen(v)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{t.web.accountExtra.twoFactorDisableTitle}</DialogTitle>
            <DialogDescription>{t.web.accountExtra.twoFactorDisableDesc}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="disable-totp">{t.web.accountExtra.twoFactorCodeLabel}</Label>
            <Input
              id="disable-totp"
              value={disableToken}
              onChange={(e) => setDisableToken(e.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDisableOpen(false)} disabled={disabling}>
              {t.common.cancel}
            </Button>
            <Button
              variant="destructive"
              onClick={() => void confirmDisable()}
              disabled={disabling || !disableToken.trim()}
            >
              {disabling && <Loader2 className="h-4 w-4 animate-spin" />}
              {t.web.accountExtra.twoFactorDisable}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  )
}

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
          <CardDescription>{t.web.accountExtra.disconnectNote}</CardDescription>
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
                    <Globe className="h-4 w-4" /> {t.common.german}
                  </span>
                </SelectItem>
                <SelectItem value="en">
                  <span className="flex items-center gap-2">
                    <Globe className="h-4 w-4" /> {t.common.english}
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

      <Separator />

      <ServerAccountCard />
      <TwoFactorCard />
    </div>
  )
}
