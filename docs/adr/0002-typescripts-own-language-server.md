# 2. TypeScript's own language server behind the editor

**Decision.** Monaco talks over a WebSocket to `tsc --lsp --stdio` on the player's computer. Monaco's built-in TypeScript is not used. A small adapter turns language server messages into Monaco's calls.

**Why.** Completion, hover and errors come from the same compiler, settings and installed packages that check the code when the diner opens. The editor and the game can't disagree, and nothing has to ship Mastra's types to the browser.

**Considered.** Monaco's own TypeScript worker with bundled types: simpler, but a heavy download, an older TypeScript, and a second truth. Ready-made language client packages: large, and made for a full VS Code in the browser.

**What it costs.** We maintain the adapter. The bridge is a way into the computer, so it checks Host and Origin, passes on known messages only, and opens only listed files.
