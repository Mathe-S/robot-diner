type Props = { name: string; onKeep(): void; onTake(): void; onCompare?(): void }

/** Shown when a file changed on disk while you were changing it here. Nothing is saved until you choose. */
export function ConflictBar({ name, onKeep, onTake, onCompare }: Props) {
  return (
    <div className="code-bar is-warning" role="alert">
      <p><b>{name} was also changed in another program.</b> Which version do you want to go on with?</p>
      <div className="row">
        <button type="button" className="button small main" onClick={onKeep}>Keep mine</button>
        <button type="button" className="button small" onClick={onTake}>Take the other</button>
        {onCompare && <button type="button" className="button small quiet" onClick={onCompare}>Compare</button>}
      </div>
    </div>
  )
}
