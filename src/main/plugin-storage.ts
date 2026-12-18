import { app, ipcMain } from 'electron'
import { createHash } from 'crypto'
import { mkdir, readFile, writeFile } from 'fs/promises'
import { join } from 'path'

const PLUGIN_ID_RE = /^[a-z0-9-]{1,64}$/
const MAX_KEY_LENGTH = 200
const MAX_VALUE_BYTES = 256 * 1024
const MAX_STORE_BYTES = 2 * 1024 * 1024

interface StoreArgs {
  pluginId?: unknown
  baseUrl?: unknown
  key?: unknown
  value?: unknown
}

interface StoreDocument {
  values: Record<string, unknown>
}

function storageDir(): string {
  return join(app.getPath('userData'), 'plugin-storage')
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '').toLowerCase()
}

function validatePluginId(pluginId: unknown): string {
  if (typeof pluginId !== 'string' || !PLUGIN_ID_RE.test(pluginId)) {
    throw new Error('Invalid plugin id')
  }
  return pluginId
}

function validateBaseUrl(baseUrl: unknown): string {
  if (typeof baseUrl !== 'string' || baseUrl.trim().length === 0) {
    throw new Error('Invalid server URL')
  }
  return normalizeBaseUrl(baseUrl)
}

function validateKey(key: unknown): string {
  if (typeof key !== 'string' || key.length === 0 || key.length > MAX_KEY_LENGTH) {
    throw new Error(`Invalid storage key (1-${MAX_KEY_LENGTH} characters required)`)
  }
  return key
}

/** Storage file per plugin + server; the file name never exposes the server URL. */
function storePath(pluginId: string, baseUrl: string): string {
  const hash = createHash('sha256')
    .update(`${pluginId}\u0000${baseUrl}`)
    .digest('hex')
    .slice(0, 40)
  return join(storageDir(), `${pluginId}-${hash}.json`)
}

async function readStore(pluginId: string, baseUrl: string): Promise<StoreDocument> {
  try {
    const raw = await readFile(storePath(pluginId, baseUrl), 'utf-8')
    const parsed = JSON.parse(raw) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const values = (parsed as { values?: unknown }).values
      if (values && typeof values === 'object' && !Array.isArray(values)) {
        return { values: values as Record<string, unknown> }
      }
    }
  } catch {
    /* missing or corrupt store starts empty */
  }
  return { values: {} }
}

async function writeStore(pluginId: string, baseUrl: string, doc: StoreDocument): Promise<void> {
  const serialized = JSON.stringify(doc)
  if (Buffer.byteLength(serialized, 'utf-8') > MAX_STORE_BYTES) {
    throw new Error('Plugin storage limit exceeded (max 2 MB per plugin and server)')
  }
  await mkdir(storageDir(), { recursive: true })
  await writeFile(storePath(pluginId, baseUrl), serialized, 'utf-8')
}

export function registerPluginStorageIpc(): void {
  ipcMain.handle('plugin-storage:get', async (_e, args: StoreArgs) => {
    const pluginId = validatePluginId(args?.pluginId)
    const baseUrl = validateBaseUrl(args?.baseUrl)
    const key = validateKey(args?.key)
    const store = await readStore(pluginId, baseUrl)
    return { value: Object.prototype.hasOwnProperty.call(store.values, key) ? store.values[key] : null }
  })

  ipcMain.handle('plugin-storage:set', async (_e, args: StoreArgs) => {
    const pluginId = validatePluginId(args?.pluginId)
    const baseUrl = validateBaseUrl(args?.baseUrl)
    const key = validateKey(args?.key)
    if (args?.value === undefined) throw new Error('Storage value is required')
    const serialized = JSON.stringify(args.value)
    if (typeof serialized !== 'string') throw new Error('Value is not JSON serializable')
    if (Buffer.byteLength(serialized, 'utf-8') > MAX_VALUE_BYTES) {
      throw new Error('Storage value too large (max 256 KB)')
    }
    const store = await readStore(pluginId, baseUrl)
    store.values[key] = JSON.parse(serialized) as unknown
    await writeStore(pluginId, baseUrl, store)
    return { ok: true }
  })

  ipcMain.handle('plugin-storage:delete', async (_e, args: StoreArgs) => {
    const pluginId = validatePluginId(args?.pluginId)
    const baseUrl = validateBaseUrl(args?.baseUrl)
    const key = validateKey(args?.key)
    const store = await readStore(pluginId, baseUrl)
    if (Object.prototype.hasOwnProperty.call(store.values, key)) {
      delete store.values[key]
      await writeStore(pluginId, baseUrl, store)
    }
    return { ok: true }
  })

  ipcMain.handle('plugin-storage:list', async (_e, args: StoreArgs) => {
    const pluginId = validatePluginId(args?.pluginId)
    const baseUrl = validateBaseUrl(args?.baseUrl)
    const store = await readStore(pluginId, baseUrl)
    return { keys: Object.keys(store.values) }
  })
}
