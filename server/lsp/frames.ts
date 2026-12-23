/** The language server's wire format: a Content-Length header, an empty line, then JSON. */
const BREAK = Buffer.from('\r\n\r\n')
const MAX_FRAME = 64 * 1024 * 1024

export function frame(message: unknown): Buffer {
  const body = Buffer.from(JSON.stringify(message))
  return Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`), body])
}

/** Returns a function that takes chunks and calls `onMessage` for each complete message. Throws on nonsense. */
export function frameReader(onMessage: (message: unknown) => void) {
  let chunks: Buffer[] = []
  let size = 0
  let wanted: number | null = null

  const join = () => {
    const all = chunks.length === 1 ? chunks[0]! : Buffer.concat(chunks)
    chunks = [all]
    return all
  }
  const drop = (all: Buffer, count: number) => {
    const rest = all.subarray(count)
    chunks = rest.length ? [rest] : []
    size = rest.length
  }
  return (chunk: Buffer) => {
    chunks.push(chunk)
    size += chunk.length
    for (;;) {
      if (wanted === null) {
        if (!size) return
        const all = join()
        const end = all.indexOf(BREAK)
        if (end < 0) {
          if (size > 8192) throw new Error('The language server sent a header that never ends.')
          return
        }
        const length = Number(/^Content-Length: *(\d+)/im.exec(all.toString('latin1', 0, end))?.[1])
        if (!Number.isSafeInteger(length) || length > MAX_FRAME) throw new Error('The language server sent a message of an impossible size.')
        drop(all, end + BREAK.length)
        wanted = length
      }
      // Large answers arrive in many chunks. They are joined once, when all are there.
      if (size < wanted) return
      const all = join()
      const body = all.toString('utf8', 0, wanted)
      drop(all, wanted)
      wanted = null
      onMessage(JSON.parse(body))
    }
  }
}
