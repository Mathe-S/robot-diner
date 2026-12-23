import { mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { sweep } from '../server/engine/run.ts'

test('only old databases are swept away', () => {
  const folder = mkdtempSync(join(tmpdir(), 'sweep-'))
  for (const name of ['old.db', 'old.db-wal', 'old.txt', 'new.db']) writeFileSync(join(folder, name), '')
  const yesterday = new Date(Date.now() - 86_400_000)
  for (const name of ['old.db', 'old.db-wal', 'old.txt']) utimesSync(join(folder, name), yesterday, yesterday)
  sweep(folder)
  expect(readdirSync(folder).sort()).toEqual(['new.db', 'old.txt'])
  rmSync(folder, { recursive: true })
})
