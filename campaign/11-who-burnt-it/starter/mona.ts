import type { TracingOptions } from '@mastra/core/observability'
import { MastraStorageExporter, Observability } from '@mastra/observability'
import type { Order } from '#diner/11-who-burnt-it'

// The diner gives this to Mastra. Without a config, nothing is written down.
export const observability = new Observability({
  configs: {},
})

// The diner passes this to run.start() as tracingOptions, once for every order.
// The office searches the traces by the orderId in their metadata.
export const label = (order: Order): TracingOptions => ({})
