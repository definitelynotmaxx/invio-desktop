import type { PluginDefinition } from './types'

/**
 * Identity helper that gives plugin authors full type checking for their definition.
 * Usage: `export default definePlugin({ ... })`.
 */
export function definePlugin(definition: PluginDefinition): PluginDefinition {
  return definition
}
