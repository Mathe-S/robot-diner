# Robot Diner

A game that teaches Mastra, five nights long.

```bash
npm install
npm run play
```

Then open http://localhost:4747. No API keys needed.

Every night has two acts. First you run the diner by hand and feel the problem. Then you write the robots' instructions in real Mastra code, and the robots run the night with it. Two stars open the next night.

| Night | You learn |
| --- | --- |
| 1. The lights go out | Steps, snapshots, crash recovery, idempotency keys |
| 2. The sticky pantry | `retries`, errors as results, `.branch()` |
| 3. Saturday rush | `.map()`, `.foreach()` with concurrency, `.parallel()`, nested workflows |
| 4. The head chef | `suspend()`, `resumeData`, `suspendData`, approval |
| 5. A robot with a brain | `Agent`, `createTool`, descriptions, schemas, helpful errors |

## What is real

The kitchen is a separate Node process running Mastra with LibSQL storage. A power cut kills it with SIGKILL, and a new process picks up the unfinished runs. The only shortcut is a one second lease on each run, where Mastra's default is fifteen.

On night five the model is a small stand-in (`src/brain.ts`), so the night is free and plays the same every time. It sees what a real model sees: the message, and each tool's name, description and input schema.

## Files

- `nights/0N/recipe.ts` is yours. The game creates it from `starter.ts` if it is missing, and never overwrites it unless you restore the starter.
- `nights/0N/answer.ts` is one answer worth three stars.
- `src/nights/0N.ts` holds the rules of a night, `src/shift.ts` runs it, `src/kitchen.ts` is the Mastra process.
- `public/` is the game in the browser. `hand.js` has the five hand-played acts, and `scene.js` draws everything.

Pixelify Sans is used under the SIL Open Font License, included in `public/font`.
