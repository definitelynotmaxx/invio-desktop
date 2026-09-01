import { api } from './client'
import type { SettingsMap, TaxDefinition } from './types'

export async function fetchSettings(): Promise<SettingsMap> {
  const res = await api.get<SettingsMap>('/settings')
  return res.data
}

export async function fetchTaxDefinitions(): Promise<TaxDefinition[]> {
  const res = await api.get<TaxDefinition[]>('/tax-definitions')
  return res.data
}