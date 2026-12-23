# 1. The kitchen is its own process

**Decision.** The diner (guests, clock, stars) runs in the game server. Mastra and the player's code run in a second Node process, connected by IPC. A power cut kills that process with SIGKILL, and a new one starts.

**Why.** The game teaches what survives a crash. Only a real crash shows that honestly. It also means that an endless loop or a broken import in the player's code can't take the game down.

**Considered.** Running Mastra inside the server and pretending to crash. That is faster, but memory would survive, and code that loses data in real life would pass.

**What it costs.** A kitchen needs a second or two to start, and every piece of equipment is a round trip between processes. Tests start many processes, so they run a few at a time. The kitchen can be killed before Mastra has saved a step that just finished, so the rules forgive work done in the last 250 milliseconds.
