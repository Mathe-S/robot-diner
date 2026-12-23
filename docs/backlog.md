# Backlog

Everything from the plan for version 2 is built. This is what is left, and what might come later. The plan itself is in the git history, in `docs/plans/robot-diner-v2/`.

## Only the player can do this

- [ ] Play the days, and write down what is confusing, slow or boring. Good samples are day 1, day 6 (the first agent day with memory) and day 11 (the first day in the office).
- [ ] Listen to the music and the sounds of all four places. They were measured, but nobody has heard them.
- [ ] Decide when the old game can go: `public/` and `src/`, with `npm run play:old`. `nights/` holds the solutions from the first version, so it stays until you say otherwise.
- [ ] Decide whether and where to publish the game. It needs a licence of its own first.

## Checks that are still open

- [ ] Run every starter and answer from day 5 on once with a real model. It needs a key and costs money. Look at:
  - goal 3 on days 8 and 10: a polite trick that the model refuses by itself is never recorded
  - "I don't know" on days 7 and 10, which is recognised by a list of phrases
- [ ] Try a fresh copy on Linux and on Windows. On macOS it works.
- [ ] Measure the frame rate on a MacBook Air M1. So far it was only measured on the computer it was built on.

## Ideas

- [ ] Endless days: random guests and trouble after day 20.
- [ ] Prop packs with a CC0 licence for the 3D scenes. For now all props are built in code.
