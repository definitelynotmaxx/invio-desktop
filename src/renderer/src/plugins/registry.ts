import type { Action, Resource } from '@/api/types'
import type { PluginDefinition, PluginManifest, PluginRecord } from './types'

export const PLUGIN_API_VERSION = 1

export const RESOURCE_ACTIONS: Record<Resource, Action[]> = {
  invoices: ['read', 'create', 'update', 'delete', 'publish', 'void', 'export'],
  quotes: ['read', 'create', 'update', 'delete', 'publish', 'export'],
  customers: ['read', 'create', 'update', 'delete'],
  products: ['read', 'create', 'update', 'delete'],
  templates: ['read', 'create', 'update', 'delete', 'install'],
  settings: ['read', 'update'],
  tax_definitions: ['read', 'create', 'update', 'delete'],
  users: ['read', 'create', 'update', 'delete']
}

const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const VERSION_RE = /^\d+\.\d+\.\d+$/

type RawManifest = Record<string, unknown>

type PluginModule = { default?: unknown }

const manifestModules = import.meta.glob('../../../../plugins/*/plugin.json', {
  eager: true
}) as Record<string, { default: unknown }>

const entryModules = import.meta.glob('../../../../plugins/*/index.tsx', {
  eager: true
}) as Record<string, PluginModule>

function folderFromKey(key: string): string {
  const match = /\/plugins\/([^/]+)\//.exec(key.replace(/\\/g, '/'))
  return match?.[1] ?? ''
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined
}

/** Validates a plugin manifest. Returns the parsed manifest or a readable error. */
export function validateManifest(
  raw: unknown,
  folder: string
): { manifest: PluginManifest | null; error: string | null } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { manifest: null, error: 'plugin.json muss ein JSON-Objekt sein.' }
  }
  const data = raw as RawManifest
  const id = asString(data.id)
  if (!id) return { manifest: null, error: 'Feld "id" fehlt in plugin.json.' }
  if (!ID_RE.test(id)) {
    return { manifest: null, error: `Ungültige Plugin-ID "${id}" (kebab-case erwartet).` }
  }
  if (id !== folder) {
    return {
      manifest: null,
      error: `Plugin-ID "${id}" stimmt nicht mit dem Ordnernamen "${folder}" überein.`
    }
  }
  const name = asString(data.name)
  if (!name) return { manifest: null, error: 'Feld "name" fehlt in plugin.json.' }
  const version = asString(data.version)
  if (!version || !VERSION_RE.test(version)) {
    return {
      manifest: null,
      error: 'Feld "version" fehlt oder ist ungültig (SemVer wie 1.0.0 erwartet).'
    }
  }
  const apiVersion = data.apiVersion === undefined ? PLUGIN_API_VERSION : data.apiVersion
  if (typeof apiVersion !== 'number' || !Number.isInteger(apiVersion)) {
    return { manifest: null, error: 'Feld "apiVersion" muss eine ganze Zahl sein.' }
  }
  if (apiVersion !== PLUGIN_API_VERSION) {
    return {
      manifest: null,
      error: `Plugin benötigt Plugin-API v${apiVersion}, die App unterstützt v${PLUGIN_API_VERSION}.`
    }
  }
  let permissions: string[] = []
  if (data.permissions !== undefined) {
    if (!Array.isArray(data.permissions)) {
      return { manifest: null, error: 'Feld "permissions" muss ein Array von Strings sein.' }
    }
    for (const entry of data.permissions) {
      if (typeof entry !== 'string' || !/^[a-z_]+:[a-z]+$/.test(entry)) {
        return {
          manifest: null,
          error: `Ungültige Berechtigung "${String(entry)}" (Format resource:action erwartet).`
        }
      }
      const [resource, action] = entry.split(':') as [Resource, Action]
      if (!RESOURCE_ACTIONS[resource]?.includes(action)) {
        return { manifest: null, error: `Unbekannte Berechtigung "${entry}".` }
      }
      permissions.push(entry)
    }
  }
  const manifest: PluginManifest = {
    id,
    name,
    version,
    apiVersion,
    permissions,
    description: asString(data.description),
    author: asString(data.author),
    minAppVersion: asString(data.minAppVersion)
  }
  return { manifest, error: null }
}

function validateDefinition(def: unknown): { definition: PluginDefinition | null; error: string | null } {
  if (!def || typeof def !== 'object') {
    return {
      definition: null,
      error: 'index.tsx muss `export default definePlugin({ ... })` bereitstellen.'
    }
  }
  const definition = def as PluginDefinition
  if (definition.routes) {
    for (const route of definition.routes) {
      if (!route || typeof route.path !== 'string' || !route.path.startsWith('/plugins/')) {
        return {
          definition: null,
          error: 'Plugin-Routen müssen mit "/plugins/" beginnen.'
        }
      }
      if (
        (typeof route.component !== 'function' && typeof route.component !== 'object') ||
        route.component === null
      ) {
        return { definition: null, error: `Route "${route.path}" hat keine Komponente.` }
      }
    }
  }
  return { definition, error: null }
}

let cachedRecords: PluginRecord[] | null = null

/** Discovers all plugins bundled at build time from the root `plugins/` folder. */
export function discoverPlugins(): PluginRecord[] {
  if (cachedRecords) return cachedRecords
  const folders = new Set<string>()
  for (const key of Object.keys(manifestModules)) folders.add(folderFromKey(key))
  for (const key of Object.keys(entryModules)) folders.add(folderFromKey(key))

  const records: PluginRecord[] = []
  for (const folder of [...folders].sort()) {
    const manifestKey = Object.keys(manifestModules).find((k) => folderFromKey(k) === folder)
    const entryKey = Object.keys(entryModules).find((k) => folderFromKey(k) === folder)
    if (!manifestKey) {
      records.push({
        id: folder,
        folder,
        manifest: null,
        definition: null,
        error: 'plugin.json fehlt im Plugin-Ordner.'
      })
      continue
    }
    const { manifest, error } = validateManifest(manifestModules[manifestKey]?.default, folder)
    if (error || !manifest) {
      records.push({ id: folder, folder, manifest: null, definition: null, error: error ?? 'Ungültiges Manifest.' })
      continue
    }
    if (!entryKey) {
      records.push({
        id: folder,
        folder,
        manifest,
        definition: null,
        error: 'index.tsx fehlt im Plugin-Ordner.'
      })
      continue
    }
    const mod = entryModules[entryKey]
    const defResult = validateDefinition(mod?.default)
    if (defResult.error || !defResult.definition) {
      records.push({
        id: folder,
        folder,
        manifest,
        definition: null,
        error: defResult.error ?? 'Ungültige Plugin-Definition.'
      })
      continue
    }
    records.push({ id: folder, folder, manifest, definition: defResult.definition, error: null })
  }

  cachedRecords = records
  return records
}
