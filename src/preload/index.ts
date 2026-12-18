import { contextBridge, ipcRenderer } from 'electron'

export interface PublicConfig {
  baseUrl: string
  username: string
  hasPassword: boolean
  encryptionAvailable: boolean
  accountName?: string
  theme?: 'light' | 'dark' | 'system'
  language?: 'de' | 'en'
}

export interface MailSettingsPublic {
  host: string
  port: number
  secure: boolean
  user: string
  from: string
  hasPassword: boolean
}

const api = {
  config: {
    get: (): Promise<PublicConfig | null> => ipcRenderer.invoke('config:get'),
    save: (input: { baseUrl: string; username: string; password?: string; language?: 'de' | 'en' }): Promise<void> =>
      ipcRenderer.invoke('config:save', input),
    clear: (): Promise<{ success: boolean }> => ipcRenderer.invoke('config:clear'),
    getPassword: (): Promise<string | null> => ipcRenderer.invoke('config:getPassword'),
    getMailSettings: (): Promise<MailSettingsPublic> => ipcRenderer.invoke('config:getMailSettings'),
    saveMailSettings: (input: {
      host: string
      port: number
      secure: boolean
      user: string
      from: string
      password?: string
    }): Promise<{ success: boolean }> => ipcRenderer.invoke('config:saveMailSettings', input),
    getInvoiceEmailMessage: (): Promise<string> => ipcRenderer.invoke('config:getInvoiceEmailMessage'),
    saveInvoiceEmailMessage: (message: string): Promise<{ success: boolean }> =>
      ipcRenderer.invoke('config:saveInvoiceEmailMessage', message),
    getAccountSettings: (): Promise<{
      username: string
      accountName: string
      theme: 'light' | 'dark' | 'system'
      language: 'de' | 'en'
    }> => ipcRenderer.invoke('config:getAccountSettings'),
    saveAccountSettings: (input: {
      accountName?: string
      theme?: 'light' | 'dark' | 'system'
      language?: 'de' | 'en'
    }): Promise<{ success: boolean }> => ipcRenderer.invoke('config:saveAccountSettings', input)
  },
  mail: {
    send: (payload: {
      to: string[]
      subject: string
      text: string
      attachment?: { filename: string; contentType: string; data: ArrayBuffer }
    }): Promise<{ accepted: string[]; rejected: string[] }> => ipcRenderer.invoke('mail:send', payload),
    sendTest: (to: string): Promise<{ accepted: string[]; rejected: string[] }> =>
      ipcRenderer.invoke('mail:sendTest', to)
  },
  dialog: {
    saveBuffer: (payload: {
      defaultFileName: string
      buffer: ArrayBuffer
      filters?: Array<{ name: string; extensions: string[] }>
    }): Promise<{ canceled: boolean; filePath: string | null }> =>
      ipcRenderer.invoke('dialog:saveBuffer', payload),
    openFile: (payload?: {
      filters?: Array<{ name: string; extensions: string[] }>
      maxSizeBytes?: number
    }): Promise<{
      canceled: boolean
      filePath: string | null
      name?: string
      base64?: string
    }> => ipcRenderer.invoke('dialog:openFile', payload)
  },
  shell: {
    openExternal: (url: string): Promise<void> => ipcRenderer.invoke('shell:openExternal', url)
  },
  print: {
    pdf: (buffer: ArrayBuffer): Promise<void> => ipcRenderer.invoke('print:pdf', buffer),
    html: (payload: { html: string; title?: string }): Promise<{ ok: boolean }> =>
      ipcRenderer.invoke('print:html', payload)
  },
  pluginStorage: {
    get: (args: { pluginId: string; baseUrl: string; key: string }): Promise<{ value: unknown }> =>
      ipcRenderer.invoke('plugin-storage:get', args),
    set: (args: { pluginId: string; baseUrl: string; key: string; value: unknown }): Promise<{ ok: boolean }> =>
      ipcRenderer.invoke('plugin-storage:set', args),
    delete: (args: { pluginId: string; baseUrl: string; key: string }): Promise<{ ok: boolean }> =>
      ipcRenderer.invoke('plugin-storage:delete', args),
    list: (args: { pluginId: string; baseUrl: string }): Promise<{ keys: string[] }> =>
      ipcRenderer.invoke('plugin-storage:list', args)
  }
}

contextBridge.exposeInMainWorld('api', api)

export type PreloadApi = typeof api