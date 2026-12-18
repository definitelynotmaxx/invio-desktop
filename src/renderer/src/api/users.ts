import { api } from './client'
import type {
  CreateUserRequest,
  PermissionsSchema,
  TwoFactorSetupResponse,
  TwoFactorVerifyResponse,
  UpdateUserRequest,
  User,
  UserMe,
  UserWithPermissions
} from './types'

export async function fetchMe(): Promise<UserMe> {
  const res = await api.get<UserMe>('/users/me')
  return res.data
}

export async function fetchPermissionsSchema(): Promise<PermissionsSchema> {
  const res = await api.get<PermissionsSchema>('/users/permissions-schema')
  return res.data
}

export async function fetchUsers(): Promise<User[]> {
  const res = await api.get<User[]>('/users')
  return res.data
}

export async function fetchUser(id: string): Promise<UserWithPermissions> {
  const res = await api.get<UserWithPermissions>(`/users/${id}`)
  return res.data
}

export async function createUser(payload: CreateUserRequest): Promise<UserWithPermissions> {
  const res = await api.post<UserWithPermissions>('/users', payload)
  return res.data
}

export async function updateUser(
  payload: UpdateUserRequest & { id: string }
): Promise<UserWithPermissions> {
  const { id, ...data } = payload
  const res = await api.put<UserWithPermissions>(`/users/${id}`, data)
  return res.data
}

export async function deleteUser(id: string): Promise<void> {
  await api.delete(`/users/${id}`)
}

export async function setupTwoFactor(): Promise<TwoFactorSetupResponse> {
  const res = await api.post<TwoFactorSetupResponse>('/users/me/2fa/setup')
  return res.data
}

export async function verifyTwoFactorSetup(token: string): Promise<TwoFactorVerifyResponse> {
  const res = await api.post<TwoFactorVerifyResponse>('/users/me/2fa/verify', { token })
  return res.data
}

export async function disableTwoFactor(token: string): Promise<{ twoFactorEnabled: boolean }> {
  const res = await api.delete<{ twoFactorEnabled: boolean }>('/users/me/2fa', {
    data: { token }
  })
  return res.data
}
