import { fetchMe } from '@/api/users'
import { useAuthStore } from './authStore'

/**
 * Loads the current user (including permissions) from `GET /users/me`.
 * Legacy servers that do not expose the endpoint are treated as unrestricted
 * (user = null); network errors other than that leave the user unset as well.
 */
export async function refreshCurrentUser(): Promise<void> {
  try {
    const me = await fetchMe()
    useAuthStore.getState().setUser(me)
  } catch {
    useAuthStore.getState().setUser(null)
  }
}
