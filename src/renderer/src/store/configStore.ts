import { create } from 'zustand'

type PublicConfig = Awaited<ReturnType<typeof window.api.config.get>>

interface ConfigState {
  config: PublicConfig | null
  loaded: boolean
  theme: 'light' | 'dark' | 'system'
  accountName: string
  load: () => Promise<void>
  save: (input: { baseUrl: string; username: string; password?: string }) => Promise<void>
  saveAccountSettings: (input: { accountName?: string; theme?: 'light' | 'dark' | 'system' }) => Promise<void>
  clear: () => Promise<void>
}

export const useConfigStore = create<ConfigState>()((set) => ({
  config: null,
  loaded: false,
  theme: 'system',
  accountName: '',
  load: async () => {
    const config = await window.api.config.get()
    set({
      config,
      loaded: true,
      theme: config?.theme ?? 'system',
      accountName: config?.accountName ?? ''
    })
  },
  save: async (input) => {
    await window.api.config.save(input)
    const config = await window.api.config.get()
    set({ config })
  },
  saveAccountSettings: async (input) => {
    await window.api.config.saveAccountSettings(input)
    const config = await window.api.config.get()
    set({
      config,
      theme: config?.theme ?? 'system',
      accountName: config?.accountName ?? ''
    })
  },
  clear: async () => {
    await window.api.config.clear()
    set({ config: null, theme: 'system', accountName: '' })
  }
}))

export function baseUrl(): string {
  return useConfigStore.getState().config?.baseUrl ?? ''
}

/** Anzeigename des Kontos (Fallback: Login-Benutzername). */
export function displayName(): string {
  const { config, accountName } = useConfigStore.getState()
  return accountName || config?.username || 'Konto'
}