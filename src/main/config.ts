import { app, safeStorage } from 'electron'
import { join } from 'path'
import { readFile, writeFile, rm } from 'fs/promises'

export interface AppConfig {
  baseUrl: string
  username: string
  /** Base64-encoded value. Encrypted via safeStorage when available, else plain base64. */
  encryptedPassword?: string
  /** Only set when safeStorage is unavailable and password was stored as plain base64. */
  plainPassword?: string
  /** SMTP-Einstellungen für den E-Mail-Versand direkt aus dieser App. */
  smtpHost?: string
  smtpPort?: number
  smtpSecure?: boolean
  smtpUser?: string
  /** Base64-encoded, same encryption as encryptedPassword. */
  smtpEncryptedPassword?: string
  smtpFrom?: string
  /** Abänderbare Standard-Nachricht beim Rechnungsversand. */
  invoiceEmailMessage?: string
  /** Anzeigename des Kontos (Sidebar/Account-Einstellungen). */
  accountName?: string
  /** Farbthema: 'system' folgt dem Betriebssystem. */
  theme?: 'light' | 'dark' | 'system'
  /** Spracheinstellung: 'de' | 'en' */
  language?: 'de' | 'en'
}

export interface MailSettings {
  host: string
  port: number
  secure: boolean
  user: string
  from: string
}

export const DEFAULT_INVOICE_EMAIL_MESSAGE = `Sehr geehrte Damen und Herren,

anbei erhalten Sie die Rechnung.

Bitte überweisen Sie den Rechnungsbetrag fristgerecht auf das in der Rechnung angegebene Konto.

Mit freundlichen Grüßen
`

function configPath(): string {
  return join(app.getPath('userData'), 'config.json')
}

export async function loadConfig(): Promise<AppConfig | null> {
  try {
    const raw = await readFile(configPath(), 'utf-8')
    const parsed = JSON.parse(raw) as Partial<AppConfig>
    if (!parsed || typeof parsed.baseUrl !== 'string' || typeof parsed.username !== 'string') {
      return null
    }
    return parsed as AppConfig
  } catch {
    return null
  }
}

function encryptSecret(value: string): string {
  if (safeStorage.isEncryptionAvailable()) {
    return Buffer.from(safeStorage.encryptString(value)).toString('base64')
  }
  return Buffer.from(value, 'utf-8').toString('base64')
}

export async function saveConfig(
  config: { baseUrl: string; username: string; password?: string; language?: 'de' | 'en' }
): Promise<AppConfig> {
  const existing = await loadConfig()
  const next: AppConfig = {
    baseUrl: config.baseUrl.trim().replace(/\/+$/, ''),
    username: config.username.trim(),
    language: config.language ?? existing?.language ?? 'en'
  }
  if (config.password !== undefined) {
    if (safeStorage.isEncryptionAvailable()) {
      next.encryptedPassword = encryptSecret(config.password)
      delete next.plainPassword
    } else {
      next.plainPassword = Buffer.from(config.password, 'utf-8').toString('base64')
      delete next.encryptedPassword
    }
  } else {
    // Preserve previously stored secret if none provided
    if (existing?.encryptedPassword) next.encryptedPassword = existing.encryptedPassword
    if (existing?.plainPassword) next.plainPassword = existing.plainPassword
  }
  await writeFile(configPath(), JSON.stringify(next, null, 2), 'utf-8')
  return next
}

export async function getPassword(): Promise<string | null> {
  const config = await loadConfig()
  if (!config) return null
  if (config.encryptedPassword && safeStorage.isEncryptionAvailable()) {
    try {
      return safeStorage.decryptString(Buffer.from(config.encryptedPassword, 'base64'))
    } catch {
      return null
    }
  }
  if (config.plainPassword) {
    return Buffer.from(config.plainPassword, 'base64').toString('utf-8')
  }
  return null
}

export async function clearConfig(): Promise<void> {
  try {
    await rm(configPath(), { force: true })
  } catch {
    // ignore
  }
}

function decryptSecret(encoded: string): string | null {
  if (safeStorage.isEncryptionAvailable()) {
    try {
      return safeStorage.decryptString(Buffer.from(encoded, 'base64'))
    } catch {
      return null
    }
  }
  return Buffer.from(encoded, 'base64').toString('utf-8')
}

export async function getSmtpPassword(): Promise<string | null> {
  const config = await loadConfig()
  if (!config?.smtpEncryptedPassword) return null
  return decryptSecret(config.smtpEncryptedPassword)
}

export async function saveMailSettings(
  settings: MailSettings & { password?: string }
): Promise<void> {
  const existing = await loadConfig()
  const next: AppConfig = {
    baseUrl: existing?.baseUrl ?? '',
    username: existing?.username ?? '',
    ...existing,
    smtpHost: settings.host.trim() || undefined,
    smtpPort: settings.port > 0 ? settings.port : undefined,
    smtpSecure: settings.secure,
    smtpUser: settings.user.trim() || undefined,
    smtpFrom: settings.from.trim() || undefined
  }
  if (settings.password !== undefined) {
    if (settings.password === '') {
      delete next.smtpEncryptedPassword
    } else {
      next.smtpEncryptedPassword = encryptSecret(settings.password)
    }
  }
  await writeFile(configPath(), JSON.stringify(next, null, 2), 'utf-8')
}

export async function getInvoiceEmailMessage(): Promise<string> {
  const config = await loadConfig()
  return config?.invoiceEmailMessage?.trim() || DEFAULT_INVOICE_EMAIL_MESSAGE
}

export async function saveInvoiceEmailMessage(message: string): Promise<void> {
  const existing = await loadConfig()
  const next: AppConfig = {
    baseUrl: existing?.baseUrl ?? '',
    username: existing?.username ?? '',
    ...existing,
    invoiceEmailMessage: message.trim() || undefined
  }
  await writeFile(configPath(), JSON.stringify(next, null, 2), 'utf-8')
}

export async function saveAccountSettings(input: {
  accountName?: string
  theme?: 'light' | 'dark' | 'system'
  language?: 'de' | 'en'
}): Promise<void> {
  const existing = await loadConfig()
  const next: AppConfig = {
    baseUrl: existing?.baseUrl ?? '',
    username: existing?.username ?? '',
    ...existing
  }
  if (input.accountName !== undefined) {
    next.accountName = input.accountName.trim() || undefined
  }
  if (input.theme !== undefined) {
    next.theme = input.theme
  }
  if (input.language !== undefined) {
    next.language = input.language
  }
  await writeFile(configPath(), JSON.stringify(next, null, 2), 'utf-8')
}