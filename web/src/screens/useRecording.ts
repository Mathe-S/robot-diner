import { useEffect, useState } from 'react'
import type { Recording } from '../../../shared/types.ts'
import { api } from '../lib/api.ts'

export function useRecording(id: string): { recording: Recording | null; error: string | null } {
  const [state, setState] = useState<{ recording: Recording | null; error: string | null }>({ recording: null, error: null })
  useEffect(() => {
    let current = true
    setState({ recording: null, error: null })
    api.run(id).then((recording) => current && setState({ recording, error: null }), (error: Error) => current && setState({ recording: null, error: error.message }))
    return () => { current = false }
  }, [id])
  return state
}
