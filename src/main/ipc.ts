import { ipcMain, dialog, BrowserWindow, safeStorage } from 'electron'
import { writeFile } from 'fs/promises'
import {
  loadConfig,
  saveConfig,
  clearConfig,
  getPassword,
  saveMailSettings,
  getInvoiceEmailMessage,
  saveInvoiceEmailMessage,
  saveAccountSettings
} from './config'
import { sendMail, MailError } from './mail'

export function registerIpc(): void {
  ipcMain.handle('config:get', async () => {
    const config = await loadConfig()
    if (!config) return null
    const {
      encryptedPassword: _enc,
      plainPassword: _plain,
      smtpEncryptedPassword: _smtp,
      ...publicConfig
    } = config
    return {
      ...publicConfig,
      hasPassword: !!(_enc || _plain),
      encryptionAvailable: safeStorage.isEncryptionAvailable()
    }
  })

  ipcMain.handle(
    'config:save',
    async (_e, input: { baseUrl: string; username: string; password?: string; language?: 'de' | 'en' }) => {
      return saveConfig(input)
    }
  )

  ipcMain.handle('config:clear', async () => {
    await clearConfig()
    return { success: true }
  })

  ipcMain.handle('config:getPassword', async () => {
    return getPassword()
  })

  ipcMain.handle('config:getMailSettings', async () => {
    const config = await loadConfig()
    return {
      host: config?.smtpHost ?? '',
      port: config?.smtpPort ?? 587,
      secure: config?.smtpSecure ?? false,
      user: config?.smtpUser ?? '',
      from: config?.smtpFrom ?? '',
      hasPassword: !!config?.smtpEncryptedPassword
    }
  })

  ipcMain.handle(
    'config:saveMailSettings',
    async (
      _e,
      input: { host: string; port: number; secure: boolean; user: string; from: string; password?: string }
    ) => {
      await saveMailSettings(input)
      return { success: true }
    }
  )

  ipcMain.handle('config:getInvoiceEmailMessage', async () => {
    return getInvoiceEmailMessage()
  })

  ipcMain.handle('config:saveInvoiceEmailMessage', async (_e, message: string) => {
    await saveInvoiceEmailMessage(message)
    return { success: true }
  })

  ipcMain.handle('config:getAccountSettings', async () => {
    const config = await loadConfig()
    return {
      username: config?.username ?? '',
      accountName: config?.accountName ?? '',
      theme: config?.theme ?? 'system',
      language: config?.language ?? 'de'
    }
  })

  ipcMain.handle(
    'config:saveAccountSettings',
    async (_e, input: { accountName?: string; theme?: 'light' | 'dark' | 'system'; language?: 'de' | 'en' }) => {
      await saveAccountSettings(input)
      return { success: true }
    }
  )

  ipcMain.handle(
    'mail:send',
    async (
      _e,
      payload: {
        to: string[]
        subject: string
        text: string
        attachment?: { filename: string; contentType: string; data: ArrayBuffer }
      }
    ) => {
      try {
        return await sendMail(payload)
      } catch (err) {
        if (err instanceof MailError) throw err
        const msg = err instanceof Error ? err.message : String(err)
        throw new MailError(`E-Mail konnte nicht gesendet werden: ${msg}`)
      }
    }
  )

  ipcMain.handle('mail:sendTest', async (_e, to: string) => {
    try {
      return await sendMail({
        to: [to],
        subject: 'Invio Desktop – Testnachricht',
        text: 'Diese E-Mail bestätigt, dass der SMTP-Versand in Invio Desktop funktioniert.'
      })
    } catch (err) {
      if (err instanceof MailError) throw err
      const msg = err instanceof Error ? err.message : String(err)
      throw new MailError(`Test-E-Mail konnte nicht gesendet werden: ${msg}`)
    }
  })

  ipcMain.handle(
    'dialog:saveBuffer',
    async (
      e,
      payload: {
        defaultFileName: string
        buffer: ArrayBuffer
        filters?: Array<{ name: string; extensions: string[] }>
      }
    ) => {
      const win = BrowserWindow.fromWebContents(e.sender) ?? undefined
      const { canceled, filePath } = await dialog.showSaveDialog(win as BrowserWindow, {
        defaultPath: payload.defaultFileName,
        filters: payload.filters ?? [{ name: 'Alle Dateien', extensions: ['*'] }]
      })
      if (canceled || !filePath) return { canceled: true, filePath: null }
      await writeFile(filePath, Buffer.from(payload.buffer))
      return { canceled: false, filePath }
    }
  )

  ipcMain.handle('shell:openExternal', async (_e, url: string) => {
    const { shell } = await import('electron')
    if (typeof url === 'string' && /^https?:\/\//.test(url)) {
      shell.openExternal(url)
    }
  })
}