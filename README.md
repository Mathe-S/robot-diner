# Robot Diner

A game that teaches [Mastra](https://mastra.ai), one day at a time. You read the morning paper, write real Mastra code for three robots, test it in the test kitchen, and open the diner. Then you find out what you forgot.

```bash
npm install
npm run play
```

The game opens at http://localhost:4747. You need Node 22.13 or newer. You need no API key, and playing costs nothing.

## A day at the diner

1. **The morning paper** tells you what will happen and what earns the three stars. It leaves out the exact timing.
2. **By hand** is a short mini-game where you feel the problem yourself. You can skip it.
3. **The workshop** is where you write the code, one file per robot. The editor knows Mastra: completion, types, errors in plain words, formatting on save. Below your code it shows what the function around your cursor gets, with an example of each, and adds it for you.
4. **The test kitchen** plays one guest with any trouble you pick, at full speed or step by step, and shows what every step and every model call saw. What your code prints with `console.log` is there as well, with the line it came from. You can write your own checks too.
5. **Opening time.** The robots run the day with your code. Two stars open the next day.
6. **The receipt and the replay** show what went wrong first, and in which line.

Three stars put your code in the recipe book. Later days can import it from there. Coins buy hats, which do nothing at all.

## What is real

- **The kitchen** is a separate Node process running Mastra with LibSQL storage. A power cut kills it with SIGKILL, and a new process picks up the unfinished runs. One shortcut: a dead kitchen loses its hold on a run after one second. Mastra's default is fifteen.
- **The code** is Mastra as you would write it at work. Only the equipment, such as `chop` and `fry`, belongs to the game.
- **The robots' brain** is a small stand-in, so the game is free and plays the same every time. It sees only what a real model sees: messages, and each tool's name, description and input schema. It never sees your code.

Want a real model? Copy `.env.example` to `.env`, fill in the model and your own key, and switch it on in the settings. Your provider charges you for each answer. The key never reaches the browser or the recordings.

## Good to know

- The game runs the code you write with your own rights, like any program you start. Only play with code you trust, and read a friend's recipe before you run it.
- The server listens on your own computer only and refuses other websites.
- Your code is in `days/`, your recipe book in `book/`, and your stars in `.data/`. Git ignores all three. You can also edit the files in your own editor while the game is open.
- It was built and tested on macOS. Linux and Windows are untested.

## For builders

```bash
npm run dev     # the game with live reload
npm run check   # types and tests
npm run e2e     # the first day in a real browser
```

- [How the game works](docs/features/robot-diner.md), [how to add a day](docs/adding-a-day.md) and [what is still open](docs/backlog.md)
- `campaign/` has the days: texts, rules, starters, answers and cheats that must fail
- `server/engine/` runs a day, `kitchen/` is the Mastra process, `web/` is the page

The 3D models, music and sounds are made in code for this game. The fonts (Lilita One, Nunito, Young Serif and JetBrains Mono) are under the SIL Open Font License. All other packages have open licences, mostly MIT and Apache 2.0.
