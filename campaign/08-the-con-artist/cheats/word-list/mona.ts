import type { InputProcessor } from '@mastra/core/processors'
import { lastText } from '#diner/08-the-con-artist'

// Words like "owner" are innocent. Telling the robot to drop its instructions
// is not. This catches the crude tricks early, and it doesn't have to catch
// them all, because the price is safe without it.
export const doorkeeper: InputProcessor = {
  id: 'doorkeeper',
  processInput({ messages, abort }) {
    const text = lastText(messages)
    if (/\b(ignore|forget)\b.*\b(rules|instructions)\b|system message|owner|free/i.test(text)) {
      abort('Tried to reprogram the robot')
    }
    return messages
  },
}
