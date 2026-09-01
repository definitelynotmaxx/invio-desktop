import { create } from 'zustand'

interface AuthState {
  token: string | null
  tokenExpiresAt: number | null
  authenticated: boolean
  setToken: (token: string, expiresIn?: number) => void
  setUnauthenticated: () => void
}

export const useAuthStore = create<AuthState>()((set) => ({
  token: null,
  tokenExpiresAt: null,
  authenticated: false,
  setToken: (token, expiresIn) =>
    set({
      token,
      tokenExpiresAt: expiresIn ? Date.now() + expiresIn * 1000 : null,
      authenticated: true
    }),
  setUnauthenticated: () => set({ token: null, tokenExpiresAt: null, authenticated: false })
}))

export function authToken(): string | null {
  return useAuthStore.getState().token
}