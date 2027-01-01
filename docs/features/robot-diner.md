# Robot Diner

A game that teaches Mastra. Each of the 20 days brings a different problem to the diner. You read what is coming, write the robots' code, test it, then open the doors and see if it holds.

It runs on the player's own computer and is easy to share. It is not a website: there are no accounts and no hosting.

## A day

```mermaid
flowchart LR
  Map[Town map] --> Paper[Morning paper]
  Paper --> Hand[Mini-game]
  Paper --> Shop[Workshop]
  Hand --> Shop
  Shop <--> Bench[Test kitchen]
  Shop --> Open[Open the diner]
  Open --> Receipt
  Receipt --> Replay
  Replay --> Shop
  Receipt --> Book[Recipe book]
```

- **The paper** tells everything except which guest and exactly when, and it says what it leaves out.
- **The mini-game** takes 60 seconds, can be skipped, and never affects stars. Boss days have none.
- **Two stars** open the next day. Best result counts, and stars are never lost.
- **Hints, docs and the answer** are free. Coins only buy looks.

The four weeks are the kitchen (workflows), the dining room (agents), the back office (quality) and the town (systems). The days themselves are in `campaign/`, and [adding a day](../adding-a-day.md) explains how they are made.

## The parts

```mermaid
flowchart TB
  subgraph Browser
    Screens
    Stage[3D stage]
    Editor[Monaco]
  end
  subgraph Server["Game server"]
    Api[HTTP API and events]
    Lsp[Language server bridge]
    Engine[Day engine]
  end
  Kitchen["Kitchen process: Mastra and the player's code"]
  Screens <--> Api
  Editor <--> Lsp
  Lsp <-- stdio --> TS["tsc --lsp"]
  Api <--> Engine
  Engine <-- IPC --> Kitchen
  Kitchen --> Db[(LibSQL)]
```

| Folder | What it does |
| --- | --- |
| `campaign/` | One folder per day: texts, rules, equipment, starter, answer, and cheats that must fail |
| `server/engine/` | The world: guests, clock, trouble, power cuts, stars. It never trusts the player's code |
| `kitchen/` | The Mastra process, the recorder, the stand-in brain and embedder |
| `server/` | Files, checks, progress, the event stream and the language server bridge |
| `web/` | Screens, editor, stage, sound and mini-games |
| `shared/` | Types and rules that both sides use |
| `days/`, `book/`, `.data/` | The player's code, recipe book and progress. Not in git |

Why it is built this way: [the kitchen is its own process](../adr/0001-the-kitchen-is-its-own-process.md), [TypeScript's own language server](../adr/0002-typescripts-own-language-server.md), [one recording for everything](../adr/0003-one-recording-for-everything.md).

## Behaviour worth knowing

- **Variants.** Every day has at least three, equally hard. A real day never picks the same one twice in a row, so code written for one guest or moment fails.
- **Unfair power cuts.** Work that finished less than 250 real milliseconds before the dark may not be saved yet. It isn't counted as a repeat, unless the robot had already moved on.
- **Slow computers.** Diner time runs on while real work is done, so a busy computer costs patience. The diner closes after 100 seconds, but not while robots are still getting things done. A check that fails on an overloaded computer is played again at a lower speed before it counts. Tests do the same with the answers.
- **"Again"** means that a robot did the same thing for the same guest before. Work that nobody needed is only marked as wrong.
- **The test kitchen** uses the same engine and a real Mastra process with its own database. Step by step holds back the answer of each piece of equipment while diner time stands still. It works for workflows and agents alike.
- **Logs.** What the player's code prints with `console.log` and its relatives shows up in the test kitchen, on the live day and in the replay, with the guest, the moment and the line. Checks show what they printed themselves. The terminal still gets everything. Prints that come from inside a library are only in the terminal, and so is everything after 500 prints from one kitchen process.
- **New today.** The guide introduces every piece of Mastra on the first day that needs it, before the hints, with an example from outside the diner. They are in `lesson.fresh` of each `info.ts`. A test compiles the examples, and fails when a day needs a piece that no day up to then introduced.
- **What you can use here.** Below the code, the editor shows what Mastra hands to the function around the cursor, and which value comes first or second. The words and examples are in `web/src/editor/text/kinds.ts`. A test compiles every one of them against the installed Mastra. It says what exists and where it goes, and leaves when and why to the hints.
- **Files on disk are the truth.** Code can be edited in another editor at the same time. Unchanged tabs reload, and changed tabs ask which version to keep.
- **The stand-in brain** sees only the messages, tools and schemas of the call. It is free and always answers the same. It obeys tricks and invents missing details, so unprotected code really fails.
- **A real model** is off at every start of the game and asks before it is used. Those days show the tokens used and never change stars. Tests can't switch it on.
- **Without WebGL** the day runs as a readable list of events. If frames drop, the stage lowers its own quality.

## Safety

- The server listens on `127.0.0.1` only and checks Host and Origin, for pages, the API and the WebSocket.
- The editor's language server may only open the player's own files, and may only read types and equipment.
- The kitchen gets the environment variables that Node needs and nothing else. With a real model on, it also gets that provider's key. The server removes the key from everything the kitchen sends back.
- The player's code runs with the player's rights. The README says so.

## Quality

Every day is tested by playing it. For each variant the starter must run and miss a star, and the answer must earn three. Every cheat must fail the goal it is meant to fail. Mastra is pinned to an exact version, so an upgrade means running all days again.

The target is 60 frames a second at 1440x900, with fewer than 150 draw calls and 200 thousand triangles.

The whole game works with a keyboard. Page changes move the title and the focus, and a key that the editor lists under Shortcuts lets Tab leave the code.

What is still open is in the [backlog](../backlog.md).
