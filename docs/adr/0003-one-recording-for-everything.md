# 3. One recording for the live day, the test kitchen and the replay

**Decision.** A run produces a list of timed events and Mastra's trace spans. The stage draws any moment from the events alone. The live day, the test kitchen and the replay differ only in who tells the time.

**Why.** The replay can jump to any moment and look the same as the day did. New days get all three views for free. A browser that joins late, or loses its connection, gets the events so far and is up to date.

**Considered.** Sending drawing commands to a live scene. That is easier for one screen, but then a replay needs its own code, and the two drift apart.

**What it costs.** The scene may not keep state that isn't in the events. The spans come from Mastra's observability through a custom exporter, so a day that teaches observability has to run the player's settings beside ours.
