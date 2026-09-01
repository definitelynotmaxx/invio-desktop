import { api } from './client'

export async function fetchDemoMode(): Promise<{ demoMode: boolean }> {
  const res = await api.get<{ demoMode: boolean }>('/demo-mode')
  return res.data
}