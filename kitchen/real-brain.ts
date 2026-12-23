/**
 * The switch to a real model, through Mastra's model router. Nothing here ever
 * returns, prints or throws the key itself. A model name that looks wrong isn't
 * repeated either, in case somebody pasted the key in its place.
 */
import { getProviderConfig, parseModelString, type MastraModelConfig } from '@mastra/core/llm'

export type Env = Record<string, string | undefined>
export type BrainStatus = { available: boolean; model: string | null; reason?: string }

const EXAMPLE = 'anthropic/claude-haiku-5-5'
const no = (reason: string, model: string | null = null): BrainStatus => ({ available: false, model, reason })

/** The provider's settings, only for names such as "anthropic/claude-haiku-5-5". */
function providerOf(model: string) {
  const { provider } = /^[\w.-]+(?:\/[\w.:@-]+)+$/.test(model) ? parseModelString(model) : { provider: null }
  return provider ? getProviderConfig(provider) : undefined
}
const keyNames = (model: string) => [providerOf(model)?.apiKeyEnvVar ?? []].flat()

/** Whether a real model could be used, in words the player understands. Safe to send to the browser. */
export function brainStatus(env: Env): BrainStatus {
  const model = env.DINER_MODEL?.trim()
  if (!model) return no(`No model is chosen. Set DINER_MODEL in your .env file, for example ${EXAMPLE}.`)
  const provider = providerOf(model)
  if (!provider) return no(`DINER_MODEL should be a provider and a model, for example ${EXAMPLE}.`)
  const name = model.slice(model.indexOf('/') + 1)
  if (!provider.models.includes(name)) return no(`Mastra doesn't know this ${provider.name} model. Check the spelling in DINER_MODEL.`)
  const keys = keyNames(model)
  if (keys.length && !keys.some((key) => env[key]?.trim())) return no(`The key for ${provider.name} is missing. Set ${keys.join(' or ')} in your .env file.`, model)
  return { available: true, model }
}

/** Only the variables the kitchen needs for a real model: the switch, the model and its one key. */
export function realBrainEnv(env: Env): Record<string, string> {
  if (!brainStatus(env).available) return {}
  const names = ['DINER_MODEL', ...keyNames(env.DINER_MODEL!.trim())]
  return { DINER_BRAIN: 'real', ...Object.fromEntries(names.flatMap((name) => (env[name] ? [[name, env[name]!.trim()]] : []))) }
}

/** The real model for new Agent({ model }). The router reads the key from the environment by itself. */
export function realBrain(env: Env): MastraModelConfig {
  const { available, model, reason } = brainStatus(env)
  if (!available) throw new Error(`The real brain can't start. ${reason}`)
  return model as MastraModelConfig
}
