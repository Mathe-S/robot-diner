# Adding a day

A day is one folder in `campaign/`. Look at `campaign/01-lights-out/` (a workflow, with power cuts) and `campaign/05-robot-brain/` (an agent) first.

## Files

| File | Job |
| --- | --- |
| `info.ts` | Everything the browser may know: paper, lesson, files, test kitchen. Pure data, typed as `DayInfo` |
| `rules.ts` | The world: variants, what each piece of equipment does, and the score. Exports `day`, typed as `Day` |
| `equipment.ts` | What the player imports as `#diner/<slug>`. Calls `use(tool, ticket, args)`, which the rules answer |
| `kitchen.ts` | Only when the standard way isn't enough. Exports `setup` (see `kitchen/setup.ts`) and needs `ownKitchen: true` in the day |
| `starter/`, `answer/` | The same file names as `info.files`, always with a `checks.ts` |
| `cheats/<name>/` | Wrong solutions that look right |
| `web/src/play/games/dayNN.ts` | The mini-game, added to `games/index.ts`. Boss days have none |
| `tests/days/dayNN.test.ts` | Three lines, like the others |

Add the day to `campaign/index.ts`.

## Rules of a good day

- The starter compiles and runs, but loses in a way you can see. It never fails with an error the player can't explain.
- The three goals fail for three different reasons, and each reason teaches something.
- The answer earns three stars on every variant (at least three, equally hard). The starter never does.
- Code written for one special guest, name or moment fails on at least one variant.
- Each cheat misses the goal named in `test.cheats`. Think of what a clever, hurried player would try.
- The paper tells everything except which guest and when. If a goal needs a fact, the player can find that fact in the paper, the guide or the equipment's comments.
- One main idea per day. The answer is at most about 100 lines in total, and short comments say why, not what.

## The world and the kitchen

The rules run in the diner process. The player's code runs in the kitchen process, which can die at any time. They talk only through `use()`. So the rules, not the player's code, decide what really happened. Never let the score trust something the player's code says about itself.

- `use()` returns `{ ms, label, kind, value, error, show, done }`. `kind: 'again'` is needless repetition, `'bad'` is a failure. `label` appears on the receipt.
- Throw trouble on purpose through `error`. Any other error in the player's code ends the day and points at the line.
- `finished(ticket, text, data)` gets what the kitchen returned for a guest.
- Use diner time (`now()`, `later()`), never the clock on the wall.
- `scenario.trouble` lists what goes wrong and for which guest (counted from 0). Every id must also be in `info.bench.trouble`, so the player can practise it. Add the id to `ticket.trouble` when it strikes, so a lost guest can be replayed.
- The test kitchen runs one guest from `info.bench.guests` through the same rules. Facts the player must not see (such as the right answer) are looked up by guest name inside `rules.ts`.

## Words

Plain, short English for people who are not native speakers. No dashes as punctuation. The tone is dry and friendly. Hints go from a question, to the idea, to code that is almost the answer. Check every Mastra name against the docs in `node_modules/@mastra/core/dist/docs/references/`, and every docs link against the page names used there.

## Checks

```bash
npx tsc -p tsconfig.game.json
```

```bash
npx vitest run tests/days/dayNN.test.ts web/src/play
```

## A kitchen of your own

`setup` gets `createMastra`, `tracing` and `recorder`. The recorder feeds the test kitchen and the replay, and `createMastra()` adds it by itself. It shows the traces that carry `tracing(job)` as metadata, and those of agents that a step calls. `recorder.learn()` tells the test kitchen about tools that depend on the guest. When Mastra starts the runs for you, as `runEvals()` and experiments do, wrap the recorder with `relay()` and write the ticket on the first span. A second step with the same name looks like a retry, so give steps that run once per guest a name with the guest in it. `campaign/15-inspection/kitchen.ts` does both.
