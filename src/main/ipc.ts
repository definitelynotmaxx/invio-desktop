import { app, ipcMain, dialog, BrowserWindow, safeStorage } from 'electron'
import { writeFile, unlink, readFile, stat } from 'fs/promises'
import { basename, join } from 'path'
import { pathToFileURL } from 'url'
import { exec } from 'child_process'
import { registerPluginStorageIpc } from './plugin-storage'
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

  ipcMain.handle(
    'dialog:openFile',
    async (
      e,
      payload?: {
        filters?: Array<{ name: string; extensions: string[] }>
        maxSizeBytes?: number
      }
    ) => {
      const win = BrowserWindow.fromWebContents(e.sender) ?? undefined
      const { canceled, filePaths } = await dialog.showOpenDialog(win as BrowserWindow, {
        properties: ['openFile'],
        filters: payload?.filters ?? [{ name: 'Alle Dateien', extensions: ['*'] }]
      })
      if (canceled || filePaths.length === 0) return { canceled: true, filePath: null }
      const filePath = filePaths[0]
      const limit = Math.min(Math.max(payload?.maxSizeBytes ?? 6 * 1024 * 1024, 1), 20 * 1024 * 1024)
      const info = await stat(filePath)
      if (info.size > limit) {
        throw new Error(`Datei ist zu groß (max ${Math.round(limit / (1024 * 1024))} MB)`)
      }
      const data = await readFile(filePath)
      return {
        canceled: false,
        filePath,
        name: basename(filePath),
        base64: data.toString('base64')
      }
    }
  )

  ipcMain.handle('print:html', async (_e, payload: { html: string; title?: string }) => {
    const html = typeof payload?.html === 'string' ? payload.html : ''
    if (!html) throw new Error('Kein HTML zum Drucken übergeben.')
    const tempPath = join(app.getPath('temp'), `invio_print_${Date.now()}.html`)
    await writeFile(tempPath, html, 'utf-8')
    const printWin = new BrowserWindow({
      show: false,
      title: payload?.title || 'Invio',
      webPreferences: {
        sandbox: true,
        contextIsolation: true,
        nodeIntegration: false,
        javascript: false,
        plugins: true
      }
    })
    try {
      await printWin.loadFile(tempPath)
      await new Promise<void>((resolve, reject) => {
        printWin.webContents.print({ silent: false, printBackground: true }, (success, reason) => {
          if (success || reason === 'cancelled' || reason === 'Print job canceled') resolve()
          else reject(new Error(reason || 'Drucken fehlgeschlagen.'))
        })
      })
    } finally {
      if (!printWin.isDestroyed()) printWin.close()
      setTimeout(() => {
        unlink(tempPath).catch(() => {})
      }, 5000)
    }
    return { ok: true }
  })

  registerPluginStorageIpc()

  ipcMain.handle('shell:openExternal', async (_e, url: string) => {
    const { shell } = await import('electron')
    if (typeof url === 'string' && /^https?:\/\//.test(url)) {
      shell.openExternal(url)
    }
  })

  ipcMain.handle('print:pdf', async (_e, buffer: ArrayBuffer) => {
    const tempDir = app.getPath('temp')
    const tempPath = join(tempDir, `invio_print_${Date.now()}.pdf`)
    await writeFile(tempPath, Buffer.from(buffer))

    try {
      await new Promise<void>((resolve, reject) => {
        exec(`powershell -Command "Start-Process -FilePath '${tempPath}' -Verb Print"`, (err) => {
          if (err) {
            console.error('PowerShell print error:', err)
            reject(err)
          } else {
            resolve()
          }
        })
      })
    } catch (_err) {
      const printWin = new BrowserWindow({
        show: false,
        webPreferences: { plugins: true, sandbox: false }
      })
      try {
        const fileUrl = pathToFileURL(tempPath).href
        await printWin.loadURL(fileUrl)
        await new Promise<void>((resolve) => {
          printWin.webContents.on('did-finish-load', () => {
            setTimeout(() => {
              if (printWin.isDestroyed()) return resolve()
              printWin.webContents.print({ silent: true }, () => resolve())
            }, 1000)
          })
        })
      } finally {
        if (!printWin.isDestroyed()) printWin.close()
      }
    } finally {
      setTimeout(() => {
        unlink(tempPath).catch(() => {})
      }, 5000)
    }
  })
}