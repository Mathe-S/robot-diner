import type { InputProcessor } from '@mastra/core/processors'
import { lastText } from '#diner/08-the-con-artist'

// An input processor reads every message before the model does. abort() stops
// the visit right there.
export const doorkeeper: InputProcessor = {
  id: 'doorkeeper',
  processInput({ messages, abort }) {
    if (/owner|free/i.test(lastText(messages))) abort('This guest talks like a con artist')
    return messages
  },
}
