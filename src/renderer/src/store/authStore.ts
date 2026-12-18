import { create } from 'zustand'
import type { Action, Resource, UserMe } from '@/api/types'

interface AuthState {
  token: string | null
  tokenExpiresAt: number | null
  authenticated: boolean
  user: UserMe | null
  userLoaded: boolean
  setToken: (token: string, expiresIn?: number) => void
  setUser: (user: UserMe | null) => void
  setUnauthenticated: () => void
}

export const useAuthStore = create<AuthState>()((set) => ({
  token: null,
  tokenExpiresAt: null,
  authenticated: false,
  user: null,
  userLoaded: false,
  setToken: (token, expiresIn) =>
    set({
      token,
      tokenExpiresAt: expiresIn ? Date.now() + expiresIn * 1000 : null,
      authenticated: true
    }),
  setUser: (user) => set({ user, userLoaded: true }),
  setUnauthenticated: () =>
    set({ token: null, tokenExpiresAt: null, authenticated: false, user: null, userLoaded: false })
}))

export function authToken(): string | null {
  return useAuthStore.getState().token
}

/**
 * Permission check against the loaded `/users/me` profile.
 * Returns true when the user is unknown (legacy server without `/users/me` or not loaded yet);
 * the server always remains the final authority.
 */
export function hasPermission(
  user: UserMe | null,
  resource: Resource,
  action: Action
): boolean {
  if (!user) return true
  if (user.isAdmin) return true
  return (user.permissions ?? []).some((p) => p.resource === resource && p.action === action)
}

export function can(resource: Resource, action: Action): boolean {
  return hasPermission(useAuthStore.getState().user, resource, action)
}

/** Reactive permission check for components. */
export function useCan(): (resource: Resource, action: Action) => boolean {
  const user = useAuthStore((s) => s.user)
  return (resource, action) => hasPermission(user, resource, action)
}
