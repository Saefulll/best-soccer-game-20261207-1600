# Kampung Kickoff — a 5v5 street soccer game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Saefulll/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Saefulll/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original 2D top-down soccer game for the
[Make the best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600)
on make.fun. Two teams of five play two 60-second halves on a walled street
pitch: pass, dribble, shoot, tackle, and beat the keeper.

- **Kampung Kites** (red, you) vs **Harbor Herons** (blue, AI).
- The match ends: half-time swaps ends, full-time shows the result, R restarts.

## Controls

| Input | Action |
| --- | --- |
| WASD / arrow keys | Move the gold-ringed player |
| SPACE | Pass to the most open teammate |
| CLICK (or K) | Shoot toward the pointer / at the goal |
| SHIFT | Sprint (drains stamina, recovers when you stop) |
| P | Pause · M | Mute · ENTER | Start · R | Restart at full-time |

## How it plays

- The carrier dribbles slower than a free runner, so defenders can catch up;
  a defender glued to the carrier for a moment wins the ball with a tackle.
- Passes go to the intended receiver, who traps them at any speed; anyone
  else can only trap a slow ball. A fast ball hitting a player is blocked —
  the keeper catches most shots and parries the very fastest ones wide.
- The keeper reads the ball: he collects slow loose balls near the goal and
  cuts across to where a fast shot will arrive, not where it is now.
- AI teammates hold a formation, press the carrier, support the attack, and
  the keeper plays the ball out after a save.
- Sound is WebAudio only (kick, whistle, crowd cheer, post) — no audio
  files, no network, no cookies. System font only.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` directly in a browser (file access is fine —
there are no fetches). `?shot=start|play|goal|end` renders one staged
frame for screenshots and stops.

## Files

```
game/index.html      page + canvas shell
game/src/config.js   tuning, palette, pitch, speeds
game/src/random.js   seeded RNG (mulberry32)
game/src/input.js    keyboard + pointer, logical coords
game/src/audio.js    WebAudio bleeps only
game/src/world.js    the pure simulation: match state, ball, tackling, goals
game/src/ai.js       team AI: pressing, formation, keeper, shooting, passing
game/src/render.js   canvas drawing: pitch, crowd, players, HUD, cards
game/src/shots.js    staged scenes for the screenshots
game/src/main.js     fixed-step loop, ?shot= staging
screenshots/        1-cover.png (mid-match) · 2-goal.png · 3-kickoff.png · 4-fulltime.png
main.ts              kit entry: copies game/ + screenshots/ to /output, writes dossier.json
```

## Build / verify

```sh
MAKEFUN_OUTPUT_DIR=out node main.ts   # run twice; outputs are byte-identical
```
