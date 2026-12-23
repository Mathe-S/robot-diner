import type { FileView } from '../files/store.ts'

/** One quiet line about all files. Only trouble is read out loud. */
export function SaveStatus({ views }: { views: FileView[] }) {
  const failed = views.find((view) => view.status === 'failed')
  const isBusy = views.some((view) => view.status === 'saving' || view.status === 'unsaved')
  const isWaiting = views.some((view) => view.status === 'conflict')
  const text = failed ? `Not saved, trying again. ${failed.problem}` : isWaiting ? 'Waiting for your choice' : isBusy ? 'Not saved yet' : views.some((view) => view.restored) ? 'Saved, with your text from last time' : 'Saved'
  return (
    <>
      <span className={failed || isWaiting ? 'code-saved warn' : 'code-saved'} data-busy={isBusy || undefined}>{text}</span>
      <span className="visually-hidden" role="status">{failed ? text : ''}</span>
    </>
  )
}
