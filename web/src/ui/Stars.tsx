import type { Stars as Value } from '../../../shared/types.ts'

export function Star({ on, size = 20 }: { on: boolean; size?: number }) {
  return (
    <svg className={on ? 'star on' : 'star'} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.500l2.900 6 6.600.900-4.800 4.600 1.200 6.500L12 17.400l-5.900 3.100 1.200-6.500L2.500 9.400l6.600-.900z" strokeWidth="1.800" strokeLinejoin="round" />
    </svg>
  )
}
export function Stars({ value, size }: { value: Value; size?: number }) {
  const n = value.filter(Boolean).length
  return <span className="stars" role="img" aria-label={`${n} of 3 stars`}>{value.map((on, i) => <Star key={i} on={on} size={size} />)}</span>
}
