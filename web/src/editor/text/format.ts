/** Prettier in the browser, in the style of the starter files. Loaded the first time you save. */
import type { Options } from 'prettier'

const STYLE: Options = { parser: 'typescript', semi: false, singleQuote: true, printWidth: 100, trailingComma: 'all', endOfLine: 'auto' }

const load = () => Promise.all([import('prettier/standalone'), import('prettier/plugins/typescript'), import('prettier/plugins/estree')])
let loading: ReturnType<typeof load> | undefined

/** Null when the code cannot be formatted, usually because of a typo in it. */
export async function formatCode(code: string, cursor = 0): Promise<{ code: string; cursor: number } | null> {
  try {
    loading ??= load()
    const [prettier, typescript, estree] = await loading.catch((error: unknown) => { loading = undefined; throw error })
    const result = await prettier.formatWithCursor(code, { ...STYLE, cursorOffset: cursor, plugins: [typescript, estree] })
    return { code: result.formatted, cursor: Math.max(0, result.cursorOffset) }
  } catch { return null }
}
