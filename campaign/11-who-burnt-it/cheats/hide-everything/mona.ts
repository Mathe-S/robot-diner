import type { TracingOptions } from '@mastra/core/observability'
import { MastraStorageExporter, Observability } from '@mastra/observability'
import type { Order } from '#diner/11-who-burnt-it'

// The filter works on field names. This list replaces Mastra's own, so token
// has to be on it again.
export const observability = new Observability({
  configs: {
    default: {
      serviceName: 'robot-diner',
      exporters: [new MastraStorageExporter()],
    },
  },
  sensitiveDataFilter: {
    sensitiveFields: ['phone', 'cardNumber', 'token'],
  },
})

// Metadata makes a trace searchable: "show me what happened to order 7".
export const label = (order: Order): TracingOptions => ({
  metadata: { orderId: order.orderId },
  hideInput: true,
  hideOutput: true,
})
