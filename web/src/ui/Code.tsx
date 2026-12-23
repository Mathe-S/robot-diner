import { useState, type ReactNode } from 'react'

export function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="codeblock">
      <pre tabIndex={0}><code>{code}</code></pre>
      <button className="button small" onClick={() => void navigator.clipboard.writeText(code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) })}>{copied ? 'Copied' : 'Copy'}</button>
    </div>
  )
}

/** Shows any value the way you would write it in code, with long ones folded away. */
export function Value({ label, value }: { label: ReactNode; value: unknown }) {
  if (value === undefined) return null
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2)
  return <div className="value"><h4>{label}</h4><pre tabIndex={0}><code>{text}</code></pre></div>
}
