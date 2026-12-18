import { api } from './client'
import type {
  CreateTaxDefinitionRequest,
  PaypalTestResult,
  SettingsMap,
  TaxDefinition,
  UpdateTaxDefinitionRequest,
  XmlProfile
} from './types'

export async function fetchSettings(): Promise<SettingsMap> {
  const res = await api.get<SettingsMap>('/settings')
  return res.data
}

/** Full update of server settings (provided keys only). */
export async function updateSettings(payload: SettingsMap): Promise<SettingsMap> {
  const res = await api.put<SettingsMap>('/settings', payload)
  return res.data
}

/** Partial update: only the provided keys are written; unknown keys stay untouched. */
export async function patchSettings(payload: SettingsMap): Promise<SettingsMap> {
  const res = await api.patch<SettingsMap>('/settings', payload)
  return res.data
}

export async function uploadLogo(file: File): Promise<{ logo: string }> {
  const form = new FormData()
  form.append('file', file, file.name)
  const res = await api.post<{ logo: string }>('/settings/logo-upload', form)
  return res.data
}

export async function testPaypal(): Promise<PaypalTestResult> {
  const res = await api.post<PaypalTestResult>('/settings/paypal/test')
  return res.data
}

export async function fetchXmlProfiles(): Promise<XmlProfile[]> {
  const res = await api.get<XmlProfile[]>('/xml-profiles')
  return res.data
}

export async function fetchTaxDefinitions(): Promise<TaxDefinition[]> {
  const res = await api.get<TaxDefinition[]>('/tax-definitions')
  return res.data
}

export async function fetchTaxDefinition(id: string): Promise<TaxDefinition> {
  const res = await api.get<TaxDefinition>(`/tax-definitions/${id}`)
  return res.data
}

export async function createTaxDefinition(
  payload: CreateTaxDefinitionRequest
): Promise<TaxDefinition> {
  const res = await api.post<TaxDefinition>('/tax-definitions', payload)
  return res.data
}

export async function updateTaxDefinition(
  payload: UpdateTaxDefinitionRequest
): Promise<TaxDefinition> {
  const { id, ...data } = payload
  const res = await api.put<TaxDefinition>(`/tax-definitions/${id}`, data)
  return res.data
}

export async function deleteTaxDefinition(id: string): Promise<void> {
  await api.delete(`/tax-definitions/${id}`)
}
