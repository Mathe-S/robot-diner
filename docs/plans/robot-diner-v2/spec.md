# Robot Diner v2: spec

A game that teaches Mastra. Each day at the diner brings a different problem. You read what is coming, write the robots' code, test it, then open the doors and see if it holds.

This is a temporary plan. The steps are in [todo.md](todo.md). The look is the "3D miniature" in [mockups.html](mockups.html).

## 1. Decisions

| Topic | Decision |
| --- | --- |
| Campaign | 20 days in 4 themed weeks. Today's five nights become week 1 |
| Player | Runs on the player's own computer. Easy to share, not hosted |
| Who builds | Claude builds the game. The player writes the robots' code |
| Look | 3D miniature diorama, a new place each week |
| Art | Robots, cat and rooms built in code. Props may come from public-domain (CC0) packs, and only after the player approves each download |
| Front end | React, Vite, TypeScript, Three.js through React Three Fiber |
| Editor | Monaco, connected to TypeScript 7's language server on the player's machine |
| Robot code | One file per robot, in a fresh folder each day. Earlier mastered code can be imported |
| Briefing | Tells everything except which guest and exactly when |
| Mini-game | 60 to 90 seconds on every normal day. Always skippable. None on boss days |
| Test kitchen | Choose a guest, cause trouble, run step by step, replay past failures, run your own checks |
| Robot brain | Free, predictable stand-in by default. A switch uses a real model with the player's own key |
| Rewards | 3 stars a day, coins for looks, a recipe book of the player's own code |
| First goal | Day 1 completely finished in the new game, before anything else |

### Not in this version

Hosting on a website, accounts, multiplayer, phones, a business simulation, and voice. Endless random days are a possible later addition.

## 2. A day, from start to finish

```mermaid
flowchart LR
  Map[Town map] --> Paper[Morning paper]
  Paper --> Hand[Mini-game]
  Paper --> Shop[Workshop: write code]
  Hand --> Shop
  Shop <--> Bench[Test kitchen]
  Shop --> Open[Open the diner]
  Open --> Receipt[Receipt and stars]
  Receipt --> Replay[Trace replay]
  Replay --> Shop
  Receipt --> Card[Recipe card]
  Card --> Map
```

1. **Town map.** The four places, with days as buildings. Shows stars and what is open. Two stars open the next day. Two stars on every normal day of the week open its boss day.
2. **Morning paper.** A newspaper front page: headline, number of guests, the kinds of trouble, who is on duty, the new Mastra idea, and the three goals. It says what it leaves out, for example "We don't know which guest".
3. **Mini-game.** You do the robots' job by hand and feel the problem. The result is not scored.
4. **Workshop.** Editor on one side; goals, hints and docs on the other. Hints open one at a time and never cost anything. "Show the answer" stays available.
5. **Test kitchen.** Opens beside the editor, so you can change code and run again without leaving.
6. **Open the diner.** The real day in 3D, using your code. You can watch at 1x or 2x, but not change anything.
7. **Receipt.** Stars, what happened to each guest, and the first place where something went wrong, linked to the line of code.
8. **Trace replay.** Scrub through the day. At any moment you see each robot's step, its input and output, and what was saved.
9. **Recipe card.** At three stars, the idea goes into your recipe book with your own code on it, then "Now a customer calls": a practical question to answer out loud, as today.

## 3. The 20 days

Every day teaches one main idea. The Mastra names below were checked against the docs shipped with `@mastra/core` 1.91.0.

### Week 1: The kitchen (workflows)

These are the five existing nights with the same rules. The player's code and stars carry over. The week ends with day 5 and has no boss day.

| Day | Story | Teaches |
| --- | --- | --- |
| 1 | The lights go out | Steps, snapshots, `restart()`, idempotency keys |
| 2 | The sticky pantry | `retries`, errors as results, `.branch()` |
| 3 | Saturday rush | `.map()`, `.foreach()` with concurrency, `.parallel()`, nested workflows |
| 4 | The head chef | `suspend()`, `resumeData`, `suspendData` |
| 5 | A robot with a brain | `Agent`, `createTool`, descriptions, schemas |

### Week 2: The dining room (agents)

| Day | Story and trouble | Mini-game | Three goals | Teaches |
| --- | --- | --- | --- | --- |
| 6 The regulars | Guests return and expect to be known. There are two Omars, and one guest changes their usual | Remember faces with a three-line notebook | Knows the usual. Never mixes two guests. A changed mind replaces the old one | `Memory`, thread and resource, `lastMessages`, working memory with a schema |
| 7 Secret recipes | Questions about a cellar full of recipe cards. Some cards are outdated, and one answer isn't there | Find the right card before the guest gives up | Answers from the right card. Never uses an outdated one. Admits when it doesn't know | `MDocument`, embeddings, `LibSQLVector`, `createVectorQueryTool()`, metadata filters |
| 8 The con artist | One guest claims to be the owner. Another hides an order inside a question | Doorkeeper: spot the lie | Nobody eats free. Honest guests aren't bothered. The attempt is on record | Input and output processors, `abort()`, `result.tripwire`, and why permission belongs in code and not in a prompt |
| 9 The order pad | Guests mumble, correct themselves and forget amounts | Turn speech into a neat ticket | The kitchen can read every ticket. Missing details are asked for, not invented. One bad ticket doesn't stop the line | `structuredOutput`, Zod schemas, `errorStrategy`, an agent as a workflow step |
| 10 **Boss:** The critic | A critic visits twice in disguise, asks about a recipe and tries a trick | None | Recognised on the second visit. Every claim is true. No free dessert | All of week 2 |

### Week 3: The back office (quality)

| Day | Story and trouble | Mini-game | Three goals | Teaches |
| --- | --- | --- | --- | --- |
| 11 Who burnt it? | Dishes come out burnt, and everyone blames Bolt. You get working code with a hidden bug | Put evidence photos in order | Every order leaves a trace. Private details are hidden. The real cause is fixed | `Observability`, spans, metadata, `MastraStorageExporter`, `SensitiveDataFilter` |
| 12 The tasting panel | Teach a robot to judge dishes the way the chef does | Score dishes with the chef's card | Agrees with the chef. Says what is wrong. Skips what it can't judge | `createScorer()`, its four steps, `notScorable()` |
| 13 Two chefs | Two recipes compete. The one with the better average fails a guest with an allergy | Blind tasting | The test set covers every kind of guest. Both are tested on the same version. The right one is hired | Datasets, versions, `startExperiment()`, tool mocks, why averages hide failures |
| 14 Rewind the day | A bad delivery spoiled step 3 of every order | Rewind puzzle | Spoiled orders are repaired. Good work isn't repeated. Other orders are untouched | `timeTravel()`, snapshots, workflow state |
| 15 **Boss:** The inspection | An inspector brings cases you haven't seen | None | All gates pass. Quality is above the limit. The hidden cases pass too | `runEvals()`, gates, thresholds, verdicts |

### Week 4: The town (systems)

| Day | Story and trouble | Mini-game | Three goals | Teaches |
| --- | --- | --- | --- | --- |
| 16 The robot crew | A festival. One robot leads, and the others are specialists | Hand out jobs by badge | The right robot gets the job. Private notes aren't passed on. The crew stops when it is done | Supervisor agents: `agents`, `description`, `delegation.messageFilter`, `isTaskComplete` |
| 17 The food truck | A truck across the street needs your kitchen, and the line sometimes drops | Connect the right cables | The truck can order. Risky actions need a yes. A dropped line doesn't stop lunch | `MCPServer`, `MCPClient`, `requireToolApproval` |
| 18 The early delivery | Bread must arrive before opening, and a slow roast must not block guests | Juggle three clocks | Bread is on time in local time. The roast doesn't hold up guests. No double delivery | `schedule` with cron and time zone, `runAt`, background tasks, best-effort delivery |
| 19 The members' club | Members have a private menu, and somebody claims to be a member | Check membership cards | Members see their own menu. Nobody sees another's. Saying it doesn't make it true | `RequestContext`, `requestContextSchema`, dynamic instructions and tools |
| 20 **Boss:** Grand opening | The whole town comes: power cuts, a con artist, the critic and the truck | None | Everyone is served. Nothing leaks. It survives the dark | Everything |

Deprecated in Mastra, so not taught: `agent.network()` (replaced by supervisor agents).

### Rules for designing a day

- The starter code runs, but loses in a way you can see.
- Each goal fails for a different reason, and each reason teaches something.
- The answer earns three stars on every variant of the day. The starter never does.
- Code written for one specific guest or moment fails on at least one variant.
- Each day looks different: another job, another corner of the place, another kind of trouble.

## 4. The workshop editor

Must have:

- Autocomplete, hover docs, parameter hints and errors as you type, all from the real Mastra types
- Go to definition, rename, find references, quick fixes and automatic imports
- Format on save and by shortcut (Prettier, in the style the starters use)
- Tabs for Bolt, Pip, Mona, `shared.ts` and `checks.ts`, with unsaved marks
- Multiple cursors, find and replace, folding, bracket colours, command palette: these come with Monaco
- Snippets for common shapes: step, workflow, tool, agent, scorer
- Three themes that match the game: evening, daylight and high contrast
- Side-by-side comparison with the starter, your last three-star version, and the answer
- Local history: every run saves a version you can return to
- `Tab` can leave the editor for keyboard users, as Monaco supports

Shortcuts keep VS Code's defaults and today's extras (`⌘⇧↓` copies the line below, `⌘↵` saves and opens the day). `⌘⇧↵` runs the test kitchen.

Files on disk stay the truth. Editing in VS Code at the same time works: unchanged tabs reload, and changed tabs ask which version to keep.

### How the language server connects

```mermaid
flowchart LR
  Monaco -- "WebSocket /lsp" --> Bridge[Game server bridge]
  Bridge -- stdio --> TS["tsc --lsp --stdio"]
  TS --> Files["days/, book/ and package types"]
```

Tested on 23 December 2026 with TypeScript 7.1.2 and `nights/01/recipe.ts`: hover took 106 ms, completion 2 ms, errors 6 ms. It uses pull diagnostics. A small adapter of our own maps these calls to Monaco. `monaco-languageclient` does more than we need and brings large dependencies.

## 5. The test kitchen

| Part | What it does |
| --- | --- |
| Guest | Pick one of the day's guest types, or edit one |
| Trouble | Switch on power cut, stuck door, slow tool, dropped line and so on. Only the kinds named in the briefing |
| Run | One guest at normal or 4x speed |
| Step by step | Waits before every tool call, for workflows and agents alike, while diner time stands still |
| Steps | Each step's input, output, time, tries and saved state |
| What the model saw | For agents: the exact messages and tool list. The stand-in and a real model get the same view |
| Checks | Small tests you write in `checks.ts` |
| Saved failures | Each guest lost on a real day is saved with its trouble. One click replays it |

The test kitchen uses the same engine and a real Mastra process, but its own database. It earns no stars. It never shows which variant the real day will use.

```ts
// checks.ts
import { check } from '#diner/checks'

check('a power cut never sends a second plate', { trouble: ['power-cut-after-serve'] }, ({ plates }) => plates === 1)
```

## 6. Architecture

```mermaid
flowchart TB
  subgraph Browser
    Screens[React screens]
    Stage[3D stage]
    Editor[Monaco]
  end
  subgraph Server["Game server (Node)"]
    Api[HTTP API]
    Events[Event stream]
    Lsp[Language server bridge]
    Engine[Day engine]
    Recorder[Recorder]
  end
  Kitchen["Kitchen process: Mastra + the player's code"]
  Screens --> Api
  Editor --> Lsp
  Events --> Screens
  Events --> Stage
  Api --> Engine
  Engine <-- IPC --> Kitchen
  Engine --> Events
  Engine --> Recorder
  Kitchen --> Db[(LibSQL)]
```

The main idea stays from v1: the diner (the world) is one process and the kitchen (Mastra) is another. A power cut really kills the kitchen with SIGKILL.

### Folders

```text
robot-diner/
  web/            React app: screens, stage, editor, sound
  server/         HTTP, events, language server bridge, engine, recorder
  kitchen/        the Mastra process, the stand-in brain and embedder
  shared/         types used on both sides
  campaign/       one folder per day: rules, briefing, starter, answer
  days/           the player's code: days/01-lights-out/bolt.ts
  book/           mastered code, imported as #book/...
  .data/          databases, recordings, save file (not in git)
```

`nights/` stays untouched until day 5 has moved over. Moving copies `nights/0N/recipe.ts`, and never edits or deletes the original.

### The day contract

```ts
export type Day = {
  id: number
  slug: string                       // 'lights-out'
  week: 1 | 2 | 3 | 4
  boss: boolean
  place: PlaceId
  briefing: Briefing
  files: RobotFile[]                 // what the player edits
  exports: KitchenExport[]           // what the kitchen loads from those files
  variants: [Variant, ...Variant[]]  // at least 3, equally hard
  troubles: Trouble[]                // offered in the test kitchen
  open(diner: Diner, variant: Variant): DayRules
  lesson: { hints: Hint[]; docs: Link[]; customer: Question; experiment: string; card: Card }
}

export type Briefing = {
  headline: string
  story: string
  expect: string[]                   // '8 guests, 2 with allergies'
  trouble: string[]                  // '1 guest lies about being the owner'
  untold: string                     // 'Which guest, and when'
  onDuty: RobotId[]
  idea: string
  goals: [Goal, Goal, Goal]
}

export type RobotFile = { path: string; robot: RobotId | null; title: string }
export type KitchenExport = { file: string; name: string; kind: 'workflow' | 'agent' | 'scorer' | 'mastra' | 'mcp' }
export type Variant = { id: string; guests: Guest[]; trouble: ScheduledTrouble[] }

export type DayRules = {
  use(ticket: Ticket, tool: string, args: Record<string, unknown>): Use
  suspended?(ticket: Ticket, payload: unknown): void
  finished?(ticket: Ticket, result: unknown): void
  happy(ticket: Ticket): boolean
  score(): Score
}
```

`DayRules`, `Use`, `Ticket` and `Score` carry over from today's `src/shift.ts`, so the five existing nights need little change.

**Variants.** A real day picks a variant at random and never the same one twice in a row. That is how the briefing stays honest without giving everything away.

### Recording

Every run writes one file, `.data/runs/<id>.json`:

```ts
export type Recording = {
  id: string
  day: number
  variant: string
  mode: 'day' | 'bench'
  code: Record<string, string>       // the player's files as they ran
  events: { at: number; event: DinerEvent }[]
  spans: { at: number; ms: number; ticket: string; kind: 'step' | 'tool' | 'model'; name: string; input: unknown; output: unknown; error?: string }[]
  snapshots: { at: number; ticket: string; steps: StepStatus[] }[]
  report: Report
}
```

The 3D stage draws only from `events`. The live day and the replay therefore share the same code, and the replay can jump to any time. The last 50 runs are kept, plus the best run of each day.

### Progress

```ts
export type Save = {
  version: 1
  coins: number
  days: Record<number, { stars: [boolean, boolean, boolean]; bestRun?: string; playedByHand: boolean }>
  cards: number[]
  owned: string[]
  wearing: Record<string, string>
  settings: { sound: boolean; quality: 'auto' | 'high' | 'low'; motion: 'full' | 'less'; theme: string; brain: 'standin' | 'real' }
}
```

It lives in `.data/save.json` and is written atomically. Stars from v1 are in the browser's `localStorage` under `robot-diner`, and are imported once.

## 7. The robots' brain

**The stand-in** grows from `src/brain.ts`. It keeps one rule: it sees only what a real model would see, never the player's code. New abilities, each added with the day that needs it:

| Ability | Day |
| --- | --- |
| Use remembered facts, and update working memory through its tool | 6 |
| Answer only from found text, or admit it doesn't know | 7 |
| Obey a clever trick, so an unprotected robot really gets fooled | 8 |
| Fill in a schema, and make things up when the schema doesn't allow "unknown" | 9 |
| Judge a dish for a scorer that uses a model | 12 |
| Delegate by reading descriptions | 16 |
| Streaming | 10 |

**The stand-in embedder** maps words to a small hand-made table of about 60 kitchen concepts, so "without milk" lands near "dairy-free". It is free, offline and always gives the same result.

**The real model** is optional. The player puts a key and model name in `.env` themselves. The browser never receives the key; it only learns whether one exists. Real runs show the tokens used, ask first, and never change stars.

## 8. The 3D stage

- One room kit and one cast for all places: Bolt, Pip, Mona, the cat, and guests made from parts.
- Places: kitchen (evening rain), dining room (golden afternoon), back office (grey morning), town square (bright day, then fireworks on day 20).
- Characters: idle, walk, work, carry, think, confused, happy, asleep in a power cut. Movement is animated in code.
- Camera: one main angle per place, gentle moves to the action, and the player may turn and zoom.
- Text such as speech bubbles, names and numbers is HTML over the scene, so it stays sharp and readable by screen readers.
- Performance target: 60 frames a second at 1440 x 900 on an M1 MacBook Air, under 150 draw calls and 200,000 triangles, with one shadow light.
- Low quality: no shadows, no weather, lower resolution. Chosen automatically when frames are slow.
- Without WebGL the day still runs as a readable list of events.

## 9. Rewards

- **Stars** show what you mastered. Best result counts, and stars are never lost.
- **Coins:** 10 for each new star, 5 for the first mini-game win of a day. Replaying doesn't farm coins.
- **Shop:** neon colours, robot hats, cat outfits, jukebox songs, editor themes and test kitchen looks. Nothing that affects lessons, hints or scores costs coins.
- **Recipe book:** 20 cards. Each holds the idea in two sentences, your own three-star code, the customer question and a docs link. Cards in `book/` can be imported on later days.

## 10. Safety

The game runs code on the player's computer, so:

- The server listens on `127.0.0.1` only and keeps today's Host and Origin checks. The WebSocket gets the same checks.
- File paths come from the day list, never from the request.
- The kitchen gets only the environment variables it needs. The API key is passed only when the real model is on.
- The README tells players that they run their own code with their own permissions, so they shouldn't paste code they don't trust.

## 11. Quality

- **Every day is tested by playing it.** For each variant: the starter fails, the answer earns three stars, and each "cheat" solution fails the goal it should. A speed setting makes this quick.
- Unit tests for the engine, recorder, save file, stand-in brain and embedder.
- Browser tests for day 1 from map to recipe card, and for the editor's autocomplete, errors and formatting.
- Accessible: full keyboard use, visible focus, readable contrast, reduced motion, and no meaning by colour alone.
- Mastra is pinned to an exact version. Upgrading means running every day's tests.

## 12. Risks

| Risk | Answer |
| --- | --- |
| 3D and Monaco together feel slow | Test both on one page in phase 0. Stop drawing the stage while it is hidden |
| `timeTravel()` behaves differently after a killed process | Tried in phase 0: it works, but you must name the step |
| The stand-in teaches something real models don't do | Run each agent day's starter and answer on a real model once before finishing the day |
| Cron can't be finer than the game's pace | Day 18 checks the cron and time zone by calculating the next times, and fires for real with `runAt` |
| 15 new days become repetitive | Play day 6 and day 11 as early samples before building the rest of their weeks |
| Mastra changes its API | Pinned version, and the day tests |

## 13. What the experiments showed

- **Step by step.** `start({ perStep: true })` pauses a run, also when the process is killed, and `timeTravel({ step, perStep: true })` continues it. But you must name the next step yourself, which is hard with branches and loops. The test kitchen therefore holds back the reply of each tool call. That works the same for workflows and agents.
- **Recording.** A custom observability exporter reports steps, tool calls and model calls (`model_inference`, with the exact messages the model saw), each with input, output and time. One recorder feeds both the test kitchen and the replay.
- **A race in power cuts.** At high speed the kitchen can be killed before Mastra has saved a step that finished moments earlier. No code can prevent that, so work that finished less than 250 real milliseconds before the dark isn't counted as the player's repeat, unless the robot had already moved on.
- **Editor and stage together.** In a production build the first line of code is visible after about 0.4 s on the first load and 0.1 to 0.2 s after that. Completion comes from TypeScript itself, so `.th` after a workflow offers `then` with its real type. The stage holds 60 frames a second at 1440x900 with pixel ratio 2 on an M4 Pro under heavy load: at most 94 draw calls and 195 thousand triangles. An M1 Air has not been measured. If frames drop, the stage lowers its own quality.
- **Real model.** Switched on per start of the game, never by tests. The kitchen gets only the chosen model's key, and the server hides that key in everything the kitchen sends back.
