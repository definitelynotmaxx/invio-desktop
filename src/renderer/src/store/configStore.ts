import { create } from 'zustand'

type PublicConfig = Awaited<ReturnType<typeof window.api.config.get>>

interface ConfigState {
  config: PublicConfig | null
  loaded: boolean
  theme: 'light' | 'dark' | 'system'
  language: 'de' | 'en'
  accountName: string
  load: () => Promise<void>
  save: (input: { baseUrl: string; username: string; password?: string; language?: 'de' | 'en' }) => Promise<void>
  saveAccountSettings: (input: { accountName?: string; theme?: 'light' | 'dark' | 'system'; language?: 'de' | 'en' }) => Promise<void>
  setLanguage: (language: 'de' | 'en') => Promise<void>
  clear: () => Promise<void>
}

export const useConfigStore = create<ConfigState>()((set, get) => ({
  config: null,
  loaded: false,
  theme: 'system',
  language: 'de',
  accountName: '',
  load: async () => {
    const config = await window.api.config.get()
    const storedLang = (localStorage.getItem('invio_lang') as 'de' | 'en') || null
    set({
      config,
      loaded: true,
      theme: config?.theme ?? 'system',
      language: config?.language ?? storedLang ?? 'de',
      accountName: config?.accountName ?? ''
    })
  },
  save: async (input) => {
    await window.api.config.save(input)
    const config = await window.api.config.get()
    if (input.language) localStorage.setItem('invio_lang', input.language)
    set({ config, language: config?.language ?? input.language ?? get().language })
  },
  saveAccountSettings: async (input) => {
    await window.api.config.saveAccountSettings(input)
    const config = await window.api.config.get()
    if (input.language) localStorage.setItem('invio_lang', input.language)
    set({
      config,
      theme: config?.theme ?? 'system',
      language: config?.language ?? input.language ?? get().language,
      accountName: config?.accountName ?? ''
    })
  },
  setLanguage: async (language: 'de' | 'en') => {
    localStorage.setItem('invio_lang', language)
    set({ language })
    const config = get().config
    if (config) {
      await window.api.config.saveAccountSettings({ language })
    }
  },
  clear: async () => {
    await window.api.config.clear()
    set({ config: null, theme: 'system', language: 'de', accountName: '' })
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