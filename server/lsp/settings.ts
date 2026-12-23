/** TypeScript's settings, chosen so that its own edits look like the rest of the player's code. */
const js = {
  format: { semicolons: 'remove' },
  preferences: {
    quoteStyle: 'single',
    // Packages that belong to the game itself. The pattern language has no "everything except".
    autoImportSpecifierExcludeRegexes: ['^\\.\\./', '^(three|react|react-dom|zustand|prettier|vite|vitest|monaco-editor|ws|tsx)(/|$)', '^@(react-three|vitejs|playwright|vitest|types|fontsource)', '^zod/'],
  },
  // The editor decides whether hints are shown.
  inlayHints: {
    parameterNames: { enabled: 'literals' }, parameterTypes: { enabled: true }, variableTypes: { enabled: true, suppressWhenTypeMatchesName: true }, functionLikeReturnTypes: { enabled: true },
  },
}

export const settingsFor = (section: unknown) => (section === 'js/ts' || section === 'typescript' ? js : null)
