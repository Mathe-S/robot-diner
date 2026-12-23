/**
 * The equipment for day sixteen. Three tools for three helpers. A tool does
 * what it is told. If somebody asks the grill for a cake, there will be a grilled cake.
 */
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { currentGuest, use } from '../../kitchen/use.ts'

const tool = (id: string, description: string) =>
  createTool({
    id,
    description,
    inputSchema: z.object({ what: z.string().describe('What the guest asked for, in their own words') }),
    execute: async ({ what }) => ({ answer: await use<string>(id, currentGuest.getStore()!, { what }) }),
  })

/** Bolt's grill: steaks, ribs, burgers and chicken. */
export const grill = tool('grill', 'Puts something on the grill.')
/** Pip's oven: cakes, pies, cookies and bread. */
export const oven = tool('oven', 'Puts something in the oven.')
/** The cat's ladder: lanterns, balloons, flowers and candles. */
export const ladder = tool('ladder', 'Hangs up decorations above the table.')

/** Walks to the table and lists what the guest asked for and doesn't have yet. For example ['pie']. */
export const whatIsMissing = () => use<string[]>('look', currentGuest.getStore()!)
