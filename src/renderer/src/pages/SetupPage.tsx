import { useState } from 'react'
import { CheckCircle2, Globe, Loader2, Plug, XCircle } from 'lucide-react'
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
import { useAuthStore } from '@/store/authStore'
import { apiErrorMessage, loginWithCredentials, verifyTwoFactor } from '@/api'
import { useTranslation, type Language } from '@/lib/i18n'
import invioLogo from '@/assets/invio.png'

type TestState = 'idle' | 'testing' | 'success' | 'error' | '2fa'

export function ConnectionForm({
  initialConfig,
  onConnected,
  onCancel
}: {
  initialConfig?: { baseUrl?: string; username?: string } | null
  onConnected?: () => void
  onCancel?: () => void
}): React.JSX.Element {
  const save = useConfigStore((s) => s.save)
  const setToken = useAuthStore((s) => s.setToken)
  const { t, language } = useTranslation()

  const [baseUrl, setBaseUrl] = useState(initialConfig?.baseUrl ?? '')
  const [username, setUsername] = useState(initialConfig?.username ?? '')
  const [password, setPassword] = useState('')
  const [twoFactorToken, setTwoFactorToken] = useState('')
  const [challengeToken, setChallengeToken] = useState<string | null>(null)
  const [testState, setTestState] = useState<TestState>('idle')
  const [error, setError] = useState<string | null>(null)

  const testConnection = async (): Promise<void> => {
    setError(null)
    setTestState('testing')
    try {
      const result = await loginWithCredentials(baseUrl, username, password)
      if (result.twoFactorRequired) {
        setChallengeToken(result.twoFactorToken ?? null)
        setTestState('2fa')
        return
      }
      await save({ baseUrl, username, password, language })
      setToken(result.token, result.expiresIn)
      setTestState('success')
      onConnected?.()
    } catch (err) {
      setTestState('error')
      setError(apiErrorMessage(err))
    }
  }

  const confirmTwoFactor = async (): Promise<void> => {
    setError(null)
    setTestState('testing')
    try {
      const result = await verifyTwoFactor(baseUrl, challengeToken!, twoFactorToken)
      await save({ baseUrl, username, password, language })
      setToken(result.token, result.expiresIn)
      setTestState('success')
      onConnected?.()
    } catch (err) {
      setTestState('2fa')
      setError(apiErrorMessage(err))
    }
  }

  const submit = (e: React.FormEvent): void => {
    e.preventDefault()
    if (!baseUrl.trim() || !username.trim() || !password) {
      setError(t.setup.requiredError)
      return
    }
    if (testState === '2fa') {
      void confirmTwoFactor()
    } else {
      void testConnection()
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {testState === '2fa' ? (
        <div className="grid gap-2">
          <Label htmlFor="2fa-code">{t.setup.totpLabel}</Label>
          <Input
            id="2fa-code"
            value={twoFactorToken}
            onChange={(e) => setTwoFactorToken(e.target.value)}
            placeholder={t.setup.totpPlaceholder}
            autoFocus
            autoComplete="one-time-code"
          />
          <p className="text-xs text-muted-foreground">{t.setup.totpHint}</p>
        </div>
      ) : (
        <>
          <div className="grid gap-2">
            <Label htmlFor="base-url">{t.setup.urlLabel}</Label>
            <Input
              id="base-url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder={t.setup.urlPlaceholder}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="username">{t.setup.usernameLabel}</Label>
            <Input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              autoCapitalize="none"
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="password">{t.setup.passwordLabel}</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>
        </>
      )}

      {error && (
        <p className="flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      )}

      {testState === 'success' && (
        <p className="flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {t.setup.success}
        </p>
      )}

      <div className="flex items-center gap-2">
        <Button type="submit" disabled={testState === 'testing'}>
          {testState === 'testing' && <Loader2 className="h-4 w-4 animate-spin" />}
          <Plug className="h-4 w-4" />
          {testState === '2fa' ? t.setup.submit2FA : t.setup.submit}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            {t.common.cancel}
          </Button>
        )}
      </div>
    </form>
  )
}

export function SetupPage(): React.JSX.Element {
  const { t, language, setLanguage } = useTranslation()

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6">
      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <img
                src={invioLogo}
                alt="Invio Logo"
                className="h-10 w-10 rounded-xl object-contain shadow-md"
              />
              <CardTitle className="text-2xl">{t.setup.title}</CardTitle>
            </div>
          </div>
          <CardDescription className="pt-2">{t.setup.description}</CardDescription>
          
          <div className="mt-4 flex items-center justify-between rounded-lg border bg-muted/40 px-3 py-2">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
              <Globe className="h-4 w-4 shrink-0" />
              <span>{t.setup.languageLabel}</span>
            </div>
            <Select
              value={language}
              onValueChange={(val) => void setLanguage(val as Language)}
            >
              <SelectTrigger className="h-8 w-32 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="de">🇩🇪 Deutsch</SelectItem>
                <SelectItem value="en">🇬🇧 English</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <ConnectionForm />
        </CardContent>
      </Card>
    </div>
  )
}