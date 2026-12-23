import { createStep, createWorkflow } from '@mastra/core/workflows'
import { z } from 'zod'
import { inventDish, servePlan } from '#diner/04-head-chef'

const order = z.object({ orderId: z.string(), craving: z.string() })
const plan = z.object({ planId: z.string(), name: z.string(), note: z.string() })

// This step runs from its first line every time it resumes. So the first line
// asks: did the chef say yes? If so, serve the plan that was approved.
const planStep = createStep({
  id: 'plan',
  inputSchema: order,
  outputSchema: z.object({ plan }),
  suspendSchema: z.object({ plan }),
  resumeSchema: z.object({ approved: z.boolean(), note: z.string().optional() }),
  execute: async ({ inputData, resumeData, suspendData, suspend }) => {
    if (resumeData?.approved && suspendData) return { plan: suspendData.plan }

    const invented = await inventDish(inputData, resumeData?.note)
    return await suspend({ plan: invented })
  },
})

const serveStep = createStep({
  id: 'serve',
  inputSchema: z.object({ plan }),
  outputSchema: z.object({ plan }),
  execute: async ({ inputData, getInitData }) => {
    await servePlan(getInitData<z.infer<typeof order>>(), inputData.plan)
    return inputData
  },
})

export const recipe = createWorkflow({
  id: 'recipe',
  inputSchema: order,
  outputSchema: z.object({ plan }),
})
  .then(planStep)
  .then(serveStep)
  .commit()
