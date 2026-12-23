/** Placeholder: connects the editor to TypeScript's language server. */
import type { Server } from 'node:http'

export function attachLsp(_server: Server, _port: number): () => void {
  return () => {}
}
