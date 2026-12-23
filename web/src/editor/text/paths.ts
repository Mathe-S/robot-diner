/** Says in words where a file outside the day's own comes from. */
export function describePath(path: string): { name: string; from: string; path: string } {
  const name = path.split('/').at(-1) ?? path
  const inModules = /.*\/node_modules\/((?:@[^/]+\/)?[^/]+)\/(.+)$/.exec(path)
  if (inModules) return { name, from: inModules[1]!.startsWith('@typescript/') ? 'TypeScript itself' : inModules[1]!, path: `${inModules[1]}/${inModules[2]}` }
  const own = /\/((kitchen|campaign|book|days)\/.+)$/.exec(path)
  const from = own?.[2] === 'book' ? 'your recipe book' : own?.[2] === 'days' ? 'another day' : 'the diner'
  return { name, from, path: own?.[1] ?? name }
}
