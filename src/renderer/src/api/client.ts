import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { baseUrl, useConfigStore } from '@/store/configStore'
import { useAuthStore, authToken } from '@/store/authStore'
import type { ApiErrorShape, LoginResponse } from './types'

export const api = axios.create({
  timeout: 20000
})

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retried?: boolean
}

export class ApiFailure extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ApiFailure'
    this.status = status
  }
}

export function apiErrorMessage(err: unknown): string {
  if (err instanceof ApiFailure) return err.message
  if (axios.isAxiosError(err)) {
    const axiosErr = err as AxiosError<ApiErrorShape>
    const data = axiosErr.response?.data
    const raw = data?.details || data?.error || data?.message || axiosErr.message
    if (typeof raw !== 'string' || raw.length === 0) return 'Unbekannter Fehler'
    if (axiosErr.response?.status === 401) return 'Nicht autorisiert – bitte Anmeldedaten prüfen.'
    if (axiosErr.response?.status === 403) return 'Keine Berechtigung für diese Aktion.'
    if (axiosErr.response?.status === 404) return 'Ressource nicht gefunden.'
    if (axiosErr.response?.status === 409) return `Konflikt: ${raw}`
    if (axiosErr.response && axiosErr.response.status >= 500) {
      return `Serverfehler (${axiosErr.response.status}): ${raw}`
    }
    if (axiosErr.code === 'ECONNABORTED') return 'Zeitüberschreitung – Server antwortet nicht.'
    return raw
  }
  if (err instanceof Error) return err.message
  return 'Unbekannter Fehler'
}

/** Führt Login durch und liefert das JWT. Wirft ApiFailure bei Fehlern. */
export async function loginWithCredentials(
  base: string,
  username: string,
  password: string
): Promise<LoginResponse> {
  try {
    const res = await axios.post<LoginResponse>(
      `${base.replace(/\/+$/, '')}/api/v1/auth/login`,
      { username, password },
      { timeout: 20000 }
    )
    return res.data
  } catch (err) {
    throw new ApiFailure(apiErrorMessage(err), (err as AxiosError)?.response?.status)
  }
}

export async function verifyTwoFactor(
  base: string,
  twoFactorToken: string,
  code: string
): Promise<LoginResponse> {
  try {
    const res = await axios.post<LoginResponse>(
      `${base.replace(/\/+$/, '')}/api/v1/auth/verify-2fa`,
      { twoFactorToken, token: code },
      { timeout: 20000 }
    )
    return res.data
  } catch (err) {
    throw new ApiFailure(apiErrorMessage(err), (err as AxiosError)?.response?.status)
  }
}

/** Führt einen Login mit den gespeicherten Zugangsdaten durch. */
export async function autoLogin(): Promise<LoginResponse> {
  const config = useConfigStore.getState().config
  if (!config?.baseUrl) throw new ApiFailure('Keine Invio-URL konfiguriert')
  const password = await window.api.config.getPassword()
  if (!password) throw new ApiFailure('Kein Passwort gespeichert')
  const result = await loginWithCredentials(config.baseUrl, config.username, password)
  if (result.twoFactorRequired) {
    throw new ApiFailure(
      'Zwei-Faktor-Authentifizierung erforderlich. Bitte in den Einstellungen anmelden.',
      401
    )
  }
  return result
}

let refreshing: Promise<string> | null = null

function tokenIsValid(): boolean {
  const { token, tokenExpiresAt } = useAuthStore.getState()
  if (!token) return false
  if (tokenExpiresAt !== null && tokenExpiresAt <= Date.now() + 10_000) return false
  return true
}

/** Stellt sicher, dass ein gültiger Token vorliegt; loggt bei Bedarf erneut ein. */
export async function ensureToken(): Promise<string> {
  if (tokenIsValid()) return useAuthStore.getState().token as string
  if (refreshing) return refreshing
  refreshing = (async () => {
    const result = await autoLogin()
    useAuthStore.getState().setToken(result.token, result.expiresIn)
    return result.token
  })().finally(() => {
    refreshing = null
  })
  return refreshing
}

api.interceptors.request.use(async (config) => {
  config.baseURL = `${baseUrl().replace(/\/+$/, '')}/api/v1`
  const token = authToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetryableConfig | undefined
    if (error.response?.status === 401 && original && !original._retried) {
      original._retried = true
      try {
        const token = await ensureToken()
        original.headers.Authorization = `Bearer ${token}`
        return api(original)
      } catch {
        useAuthStore.getState().setUnauthenticated()
      }
    }
    return Promise.reject(error)
  }
)

/** Globaler Reset (z.B. nach Config-Änderung). */
export function resetApiState(): void {
  useAuthStore.getState().setUnauthenticated()
}