import { recipe, type Case, type State } from '#diner/14-rewind-the-day'

// One of yesterday's orders is on the desk. Its run is still in storage.
export async function repair({ runId, recalled, fresh }: Case) {
  const saved = await recipe.getWorkflowRunById(runId)
  const order = saved?.payload as { orderId: string; dish: string }

  // To be safe, cook everything again, from the first step.
  const run = await recipe.createRun({ runId })
  await run.start({ inputData: order, initialState: { sack: fresh, wish: '' } })
}
