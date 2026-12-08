# Trials — Kampung Kickoff

Headless play-tests of the pure simulation (`game/src/world.js` + `ai.js`,
no DOM): a scripted human (chase the ball; dribble at the goal and shoot
inside 240 px) plays full matches against the AI, seeds 1–8.

## Final run (8 Dec 2026, after all fixes below)

| Seed | Score | Shots | Saves | Blocks | Goals |
| --- | --- | --- | --- | --- | --- |
| 1 | 5–3 | 14 | 29 | 32 | 8 |
| 2 | 4–3 | 20 | 37 | 32 | 7 |
| 3 | 12–4 | 23 | 34 | 25 | 16 |
| 4 | 10–3 | 20 | 30 | 29 | 13 |
| 5 | 15–9 | 23 | 31 | 23 | 24 |
| 6 | 6–3 | 15 | 32 | 29 | 9 |
| 7 | 11–4 | 23 | 33 | 24 | 15 |
| 8 | 11–3 | 18 | 26 | 30 | 14 |

Every match reached full-time; no NaN in ball or player state. Scoring is
high on purpose — arcade soccer, two 60-second halves — and a real player
shoots better than the scripted bot. The sim still favours the human side a
little (the scripted carrier shoots whenever it is in range).

## Bugs found and fixed by the play-tests

1. **Zero goals (5/5 matches 0–0).** Any player within 18 px of a loose
   ball instantly trapped it, so 800 px/s shots were caught by keepers and
   defenders. Fixed: only the intended pass receiver traps a fast ball;
   everyone else traps it only under 400 px/s, and a fast ball hitting a
   player is blocked (deflected) instead.
2. **Shots sailed over the bar.** Shot rise (vz 120–210) left the ball
   above the crossbar height (z < 30) when it reached the line. Fixed: shots
   rise less (vz 80–160) so they arrive under the bar.
3. **The keeper conceded own goals.** He stood 26 px behind the goal line,
   so a block pushed the ball over it. Fixed: he stands 10 px inside the
   pitch.
4. **Blocks could not happen in time.** The take/block check was gated on
   the ball having travelled 0.3 s, which is most of a shot's flight. Fixed:
   blocks are ungated; only non-intended takes keep the timer.
5. **The keeper chased shots instead of intercepting them.** A loose ball
   within 190 px of the goal made him run at its current position, which a
   fast ball outruns sideways. Fixed: he only collects slow loose balls;
   fast balls get the projected-arrival intercept.
6. **Every shot scored.** The keeper's parry bounced straight back into the
   box for a tap-in, and he was tackled in his own box after a save.
   Fixed: he catches shots under 750 px/s, parries the fastest ones wide,
   keepers can never be tackled, and all blocks push the rebound toward the
   nearer touchline.
7. **Point-blank shots were unstoppable.** The carrier dribbled at full
   speed and defenders chasing from behind never closed the gap. Fixed: the
   carrier dribbles at 0.85× speed, and the pressing defender cuts the lane
   to the goal instead of chasing the carrier's heels.
8. **HUD overlap (found from the screenshots, not the sim).** The score and
   the clock were drawn at the same spot and garbled each other. Fixed: the
   score sits above the clock + half line.

## Screenshots

Taken with headless Chrome 158 via a CDP-over-pipe driver (`file://` URL,
`?shot=` staging), all 1280×720 PNG, each under 256 KiB:

| File | Scene |
| --- | --- |
| `screenshots/1-cover.png` (60 KB) | Mid-match, 1–0, 0:37 left in the 1st half |
| `screenshots/2-goal.png` (74 KB) | GOAL! celebration, 2–1 |
| `screenshots/3-kickoff.png` (92 KB) | Title card over the opening formation |
| `screenshots/4-fulltime.png` (64 KB) | Full-time, Kites win 3–2 |

Viewed in the browser: pitch, both goals with nets, seeded crowd, numbered
players, gold ring on the controlled player, stamina bar, scoreboard and
clock all render correctly.

## Grader-way runs

```sh
MAKEFUN_OUTPUT_DIR=out1 node main.ts
MAKEFUN_OUTPUT_DIR=out2 node main.ts
diff -r out1 out2   # byte-identical
```

(See the build report for the exact result of these runs.)
