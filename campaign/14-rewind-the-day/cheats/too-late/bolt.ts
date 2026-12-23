import { recipe, type Case, type State } from '#diner/14-rewind-the-day'

export async function repair({ runId, recalled, fresh }: Case) {
  // The stored run remembers its state as it was at the end, with the sack it
  // used. Most orders need no repair.
  const saved = await recipe.getWorkflowRunById(runId)
  const state = saved?.initialState as State | undefined
  if (state?.sack !== recalled) return

  // Continue from the first bad step. The old state comes back with the run,
  // so keep all of it except the sack.
  const run = await recipe.createRun({ runId })
  await run.timeTravel({
    step: 'bake',
    inputData: { ...saved!.payload, sack: fresh } as any,
    initialState: { ...state, sack: fresh },
  })
}
