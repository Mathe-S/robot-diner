# Robot Diner v2: todo

Read [spec.md](spec.md) first. Claude does every step, except those marked **You**.

**Rules for every step**

- The old game keeps working with `npm run play` until step 6.7.
- Never edit, move or delete `nights/*/recipe.ts` or anything in `days/` that the player wrote.
- A step is finished when its "Done when" is true and `npm run check` passes (types, unit tests, day tests).

## Order

```mermaid
flowchart LR
  P0[0 Prove it] --> P1[1 Foundation]
  P1 --> P2[2 Engine]
  P1 --> P3[3 Editor]
  P1 --> P4[4 Stage]
  P2 --> P5[5 Day 1 complete]
  P3 --> P5
  P4 --> P5
  P5 --> P6[6 Days 2 to 5]
  P5 --> P7[7 Rewards]
  P5 --> P8[8 Brains]
  P6 --> P9[9 Week 2]
  P8 --> P9
  P9 --> P10[10 Week 3]
  P10 --> P11[11 Week 4]
  P7 --> P12[12 Ready to share]
  P11 --> P12
  P12 --> P13[13 Close the plan]
```

**Can run in parallel:** phases 2, 3 and 4. Later, phases 6, 7 and 8. Inside weeks 2 to 4, the marked days.

---

## Phase 0: Prove the risky parts

Small experiments in `spikes/`, deleted at the end of the phase.

- [x] 0.1 **You:** agree to `git init` in `robot-diner/`. There is no version control yet, so nothing can be undone. Add `.env` to `.gitignore`, check that no keys or databases are included, then commit everything as it is.
- [x] 0.2 Connect Monaco to `tsc --lsp --stdio` through a WebSocket: completion, hover, errors. Done when typing `.th` after a workflow offers `then` with its real type.
- [x] 0.3 Put the 3D mockup and Monaco on one page. Measure frames, memory and load time. Done when the numbers are written into the spec, along with a decision if they miss the target.
- [x] 0.4 Run day 1's answer with `perStep: true`, kill the process between steps, and continue. Done when the exact sequence of calls is written down.
- [x] 0.5 Record a workflow and an agent run through `run.stream()` and an observability exporter. Done when both give step and tool inputs, outputs and times for the `Recording` type.
- [x] 0.6 Put the results into `spec.md` and delete `spikes/`.

## Phase 1: Foundation

- [x] 1.1 Create `web/`, `server/`, `kitchen/`, `shared/`, `campaign/`, `days/` and `book/`. Add Vite, React and TypeScript settings, and the `#diner/*` and `#book/*` import names.
- [x] 1.2 Scripts: `dev` (new game), `play` (old game, for now), `check`, `test`. Add Vitest.
- [x] 1.3 Write the shared types from the spec: `Day`, `Briefing`, `Variant`, `Recording`, `Save`, `DinerEvent`.
- [x] 1.4 New server with routes, the event stream, and the Host and Origin checks. Done when tests show that a foreign origin is refused on HTTP and WebSocket.
- [x] 1.5 Save file: atomic writes, a version number, and a one-time import of v1 stars.
- [x] 1.6 App shell: routes for map, paper, mini-game, workshop, day and receipt, with a shared state store. Placeholder screens only.
- [x] 1.7 Design basics: colours, type, spacing, buttons, panels, focus and reduced motion, taken from the mockup. Done when one page shows every part in all three themes.

## Phase 2: Engine (parallel with 3 and 4)

- [x] 2.1 Move `shift.ts`, `kitchen.ts`, `use.ts` and `messages.ts` into the new folders, split by job. Behaviour stays the same.
- [x] 2.2 Load a `Day` from `campaign/`, with several robot files and the exports the day asks for.
- [x] 2.3 Error locations for any of the player's files, not only `recipe.ts`.
- [x] 2.4 Variants: random choice, never the same twice in a row.
- [x] 2.5 Speed setting for the world, so tests run fast. The lease time stays real.
- [x] 2.6 Recorder: events, spans and snapshots, keeping the last 50 runs and each day's best.
- [x] 2.7 Move day 1's rules to `campaign/01-lights-out/` with three variants of the power cuts.
- [x] 2.8 Day test tool: `testDay(day)` runs starter, answer and cheats on every variant. Done when day 1 passes, and an answer that hard-codes one order fails.
- [x] 2.9 Test kitchen engine: one guest, chosen trouble, separate database, normal and 4x speed.
- [x] 2.10 Step-by-step runs, using what 0.4 found. Agents pause at each tool call.
- [x] 2.11 Run the player's `checks.ts` and return clear results.
- [x] 2.12 Save failed guests from real days, and replay them on the bench.

## Phase 3: Editor (parallel with 2 and 4)

- [x] 3.1 Language server bridge: start, restart after a crash, stop with the game. Only files in `days/` and `book/` can be opened.
- [x] 3.2 Adapter, part one: completion with automatic imports, hover, parameter hints, errors. Turn off Monaco's own TypeScript.
- [x] 3.3 Adapter, part two: definition, references, rename, quick fixes, semantic colours.
- [x] 3.4 Tabs per robot with unsaved marks. Opening Mastra's types shows them read-only.
- [x] 3.5 Prettier on save and by shortcut.
- [x] 3.6 Saving, and changes made in another editor: reload clean tabs, ask about changed ones. Done when tests show no typed text is ever lost.
- [x] 3.7 Friendlier error messages, carrying over the rules in `check.ts` (first typo only, name clashes).
- [x] 3.8 Snippets, three themes, shortcuts and a short shortcut list.
- [x] 3.9 Local history, and comparison with the starter, best version and answer.

## Phase 4: 3D stage (parallel with 2 and 3)

- [x] 4.1 React Three Fiber stage with camera, light, automatic quality and pausing while hidden.
- [x] 4.2 Room kit from the mockup: walls, floor, counter, stove, shelves, stools, lamps, signs.
- [x] 4.3 Robots with poses: idle, walk, work, carry, think, confused, happy, asleep.
- [x] 4.4 Guests from parts, and the cat.
- [ ] 4.5 **You:** choose whether to use CC0 prop packs. Claude shows names, sources, sizes and licences first. If not, props are built in code. *(All props are built in code for now, and nothing had to be downloaded.)*
- [x] 4.6 The kitchen place: evening, rain, and the power cut.
- [x] 4.7 Event player: turns `DinerEvent`s into movement. It can play, pause, change speed and jump to any time. Done when jumping to a moment looks the same as playing up to it.
- [x] 4.8 Speech bubbles, names and numbers as HTML over the scene.
- [x] 4.9 Move the sounds over, and add footsteps and room sound.
- [x] 4.10 The readable list of events for computers without WebGL.

## Phase 5: Day 1 complete

The first real milestone. Everything later copies this.

- [x] 5.1 Town map with four places. Only the kitchen is open.
- [x] 5.2 Morning paper, filled from `Briefing`.
- [x] 5.3 Mini-game base (lanes, keys, timer, skip), and day 1's game moved from `hand.js` to the 3D stage.
- [x] 5.4 Workshop: editor, goals, hints, docs, answer.
- [x] 5.5 Test kitchen screen: guest, trouble, run, step by step, steps table, checks, saved failures.
- [x] 5.6 The real day on the stage, with 1x and 2x speed.
- [x] 5.7 Receipt: stars, guests, and a link to the line where it first went wrong.
- [x] 5.8 Trace replay: timeline per robot, step details, saved state, jump to the mistake.
- [x] 5.9 Copy `nights/01/recipe.ts` to `days/01-lights-out/bolt.ts`, with the import paths changed in the copy. Done when the copy earns the same stars as before.
- [ ] 5.10 Browser tests from map to receipt. Check keyboard use, contrast, reduced motion and the performance target.
- [ ] 5.11 **You:** play day 1. Write down what is confusing, slow or boring. Fix that before going on.

## Phase 6: Days 2 to 5 (parallel with 7 and 8)

For each day: rules with three variants, paper, mini-game, bench troubles, stage actions, copied player code, day tests.

- [x] 6.1 Day 2, the sticky pantry
- [x] 6.2 Day 3, Saturday rush
- [x] 6.3 Day 4, the head chef
- [x] 6.4 Day 5, a robot with a brain
- [x] 6.5 Bench for agents: show exactly which messages and tools the model saw.
- [ ] 6.6 **You:** play days 2 to 5.
- [ ] 6.7 Point `npm run play` at the new game. *(Done. The old game still opens with `npm run play:old`.)* Remove `public/` and the old `src/` once you have played the new one. Keep `nights/` until you say it can go.

## Phase 7: Rewards (parallel with 6 and 8)

- [x] 7.1 Coins for new stars and first mini-game wins. Done when tests show that replaying doesn't farm coins.
- [x] 7.2 Recipe book: cards with your code, the customer question and the docs link.
- [x] 7.3 Import mastered code through `#book/...`, with a clear message if a card isn't earned yet.
- [x] 7.4 Shop with looks for robots, cat, neon, jukebox and editor.

## Phase 8: Brains (parallel with 6 and 7)

- [x] 8.1 Split `brain.ts` into reading the message, choosing a tool, filling input and answering. Day 5 gives the same results as before.
- [x] 8.2 Add the current model interface version and streaming.
- [x] 8.3 The stand-in embedder and its concept table, with tests for pairs that must be near and far.
- [x] 8.4 Real model switch: key and model name from `.env`, a clear "no key" state, a question before the first paid run, and tokens used.
- [x] 8.5 Tests that the stand-in never reads the player's code, and that the key never reaches the browser, recordings or logs.

## Phase 9: Week 2, the dining room (needs 6 and 8)

- [x] 9.1 Dining room place: golden afternoon, tables, door, cellar stairs.
- [x] 9.2 Day 6, the regulars. The stand-in learns to use memory.
- [ ] 9.3 **You:** play day 6 as a sample of the new kind of day. Adjust the plan for the rest.
- [x] 9.4 Day 7, secret recipes. The stand-in answers only from found text. *(parallel)*
- [ ] 9.5 Day 8, the con artist. The stand-in can be fooled. *(parallel)*
- [ ] 9.6 Day 9, the order pad. The stand-in fills in schemas. *(parallel)*
- [ ] 9.7 Day 10, boss: the critic.
- [ ] 9.8 Run every starter and answer once on a real model, with your key and your OK for the cost. Correct the stand-in where it misleads.
- [ ] 9.9 **You:** play the week.

## Phase 10: Week 3, the back office

- [x] 10.1 Office place: grey morning, desk, filing cabinets, evidence board, tasting table.
- [x] 10.2 Day 11, who burnt it?, with a hidden bug and the player's own traces shown in the replay.
- [ ] 10.3 **You:** play day 11 as a sample.
- [x] 10.4 Day 12, the tasting panel. The stand-in can judge. *(parallel)*
- [x] 10.5 Day 14, rewind the day. *(parallel)*
- [x] 10.6 Day 13, two chefs. Uses the scorer from day 12.
- [x] 10.7 Day 15, boss: the inspection, with hidden cases.
- [ ] 10.8 Real model check, as in 9.8.
- [ ] 10.9 **You:** play the week.

## Phase 11: Week 4, the town

- [x] 11.1 Town square place: festival, food truck, bakery, club door.
- [ ] 11.2 Day 16, the robot crew. The stand-in can delegate. *(parallel)*
- [x] 11.3 Day 17, the food truck, with a second process as the truck. *(parallel)*
- [ ] 11.4 Day 18, the early delivery. Checks the cron and time zone by calculation, and fires for real with `runAt`. *(parallel)*
- [ ] 11.5 Day 19, the members' club. *(parallel)*
- [ ] 11.6 Day 20, boss: grand opening, with an ending worth the wait.
- [ ] 11.7 Real model check, as in 9.8.
- [ ] 11.8 **You:** play the week.

## Phase 12: Ready to share

- [ ] 12.1 First start: check the Node version, install, create folders, open the browser. Clear messages when something is missing.
- [ ] 12.2 README: how to play, what is real, what is a stand-in, and the note about running your own code.
- [ ] 12.3 Test a fresh copy in an empty folder, on macOS and in a Linux container. Say clearly that Windows is untested, unless it gets tested.
- [ ] 12.4 Licences for the font, props and packages.
- [ ] 12.5 Full pass on speed, accessibility and wording across all 20 days.
- [ ] 12.6 **You:** decide whether and where to publish it.

## Phase 13: Close the plan

- [ ] 13.1 Fold the result into `docs/features/robot-diner.md`. Write ADRs in `docs/adr/` only for real architecture decisions: the separate kitchen process, the language server bridge, and one recording for both live day and replay. Repoint links to this plan. Move open wishes, such as endless days, to `docs/backlog.md`. Then delete `docs/plans/robot-diner-v2/`.
