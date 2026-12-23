/** Small helpers for reading a JSON schema. */
import type { Schema } from './types.ts'

const NULL = (schema: Schema) => schema.type === 'null' || schema.const === null

/** Follows references and "this or null" to the part that says what goes in. */
export function resolve(schema: Schema, root: Schema): Schema {
  if (schema.$ref) {
    const target = schema.$ref.split('/').slice(1).reduce<unknown>((value, key) => (value as Record<string, unknown> | undefined)?.[key], root) as Schema | undefined
    return target ? resolve({ ...target, description: schema.description ?? target.description }, root) : {}
  }
  const options = schema.anyOf ?? schema.oneOf
  if (options) {
    const main = options.find((option) => !NULL(option))
    return main ? { ...resolve(main, root), ...(schema.description && { description: schema.description }) } : schema
  }
  if (schema.allOf?.length === 1) return resolve({ ...schema.allOf[0]!, description: schema.description }, root)
  return schema
}

export const allowsNull = (schema: Schema): boolean =>
  NULL(schema) || (Array.isArray(schema.type) && schema.type.includes('null')) || (schema.enum?.includes(null) ?? false) || (schema.anyOf ?? schema.oneOf ?? []).some(allowsNull)

export function typeOf(schema: Schema): string {
  const type = Array.isArray(schema.type) ? schema.type.find((t) => t !== 'null') : schema.type
  return type ?? (schema.properties ? 'object' : schema.items ? 'array' : typeof (schema.enum?.[0] ?? schema.const ?? '') === 'number' ? 'number' : 'string')
}

/** The option that means "I don't know", if the schema has one. */
export const unknownOption = (schema: Schema) =>
  [...(schema.enum ?? []), ...(schema.anyOf ?? schema.oneOf ?? []).flatMap((option) => [option.const, ...(option.enum ?? [])])].find((option): option is string => typeof option === 'string' && /^(unknown|unclear|unsure|missing|not[ _-]?(given|said|stated|sure)|unspecified|none|n\/a)$/i.test(option))
