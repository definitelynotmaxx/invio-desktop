import { api } from './client'
import type { CreateTemplateRequest, Template } from './types'

export async function fetchTemplates(): Promise<Template[]> {
  const res = await api.get<Template[]>('/templates')
  return res.data
}

export async function fetchTemplate(id: string): Promise<Template> {
  const res = await api.get<Template>(`/templates/${id}`)
  return res.data
}

export async function createTemplate(payload: CreateTemplateRequest): Promise<Template> {
  const res = await api.post<Template>('/templates', payload)
  return res.data
}

export async function deleteTemplate(id: string): Promise<void> {
  await api.delete(`/templates/${id}`)
}

/** Renders a template preview with sample data (or provided overrides) and returns HTML. */
export async function previewTemplate(id: string, data?: Record<string, unknown>): Promise<string> {
  const res = await api.post<string>(`/templates/${id}/preview`, data ?? {}, {
    responseType: 'text',
    headers: { Accept: 'text/html' },
    transformResponse: [(d: string) => d]
  })
  return typeof res.data === 'string' ? res.data : String(res.data)
}

/** Re-installs a template from its stored manifest URL. */
export async function updateTemplateFromManifest(id: string): Promise<Template> {
  const res = await api.post<{ ok: boolean; template: Template }>(`/templates/${id}/update`)
  return res.data.template
}

/** Installs a template from a remote manifest URL (YAML or JSON). */
export async function installTemplateFromManifest(url: string): Promise<Template> {
  const res = await api.post<Template>('/templates/install-from-manifest', { url })
  return res.data
}

/** Uploads a template .zip archive as multipart form data. */
export async function uploadTemplateZip(file: File): Promise<Template> {
  const form = new FormData()
  form.append('file', file, file.name)
  const res = await api.post<Template>('/templates/upload', form)
  return res.data
}

/**
 * Legacy server-side file import (`POST /templates/load-from-file`).
 * The path is read on the server machine; the desktop UI reads local files
 * in the renderer and creates the template via `createTemplate` instead.
 */
export async function loadTemplateFromServerFile(payload: {
  filePath: string
  name: string
  isDefault?: boolean
  highlightColor?: string
}): Promise<Template> {
  const res = await api.post<Template>('/templates/load-from-file', payload)
  return res.data
}
