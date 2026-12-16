# Double Take — Case Files

[![make.fun](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/yangzhid2020-ai/spot-the-difference-2/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/yangzhid2020-ai/spot-the-difference-2/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)

Built for make.fun's "Make the best spot the difference game" bounty.
You run a small detective bureau for visual evidence: every case folder
holds two photographs taped side by side, Exhibit A (the original) and
Exhibit B (the suspect copy). Somebody has tampered with one of them.
Your job is to ring every forgery before the case clock hits zero.

## The eight cases

1. **Harbor Town** — fishing port at dawn, lighthouse, sailboats (5 differences)
2. **Mountain Village** — postcard chalets beneath snowy peaks (6)
3. **Night Market** — lantern strings, food stalls, a ferris wheel (7)
4. **The Old Zoo** — giraffe, elephant, monkeys, penguins (8)
5. **Snow Camp** — igloo, tents and a snowman at dusk (9)
6. **Orbital Station** — domes, robots and aliens under ringed planets (10)
7. **Sakura Shrine** — torii gates, festival stalls, falling petals (9)
8. **Coral City** — jellyfish, sea turtles and a pearl clam downtown (10)

Each scene is drawn procedurally from 60+ hand-built Canvas objects, and
the tampering takes seven forms: something **vanishes**, **changes
colour**, **shifts position**, **mirrors**, **resizes**, **gets its
lettering altered**, or **appears out of nowhere**. A fresh seed re-plants
the forgeries on every visit, so no two runs hide them in the same spots.

## How to play

- **Click** a difference in either photograph and both copies get ringed.
- A wrong click costs 40 points and knocks **5 seconds** off the clock.
- Finding differences in quick succession builds a **combo** for bonus
  points, and **three finds in a row earn a free hint** — keep an eye on
  the streak stars.
- **H** spends a hint (the magnifier glints over one hiding spot),
  **M** toggles the hover **magnifier**, **P** pauses, **S** mutes sound.
- Closing a case unlocks the next one; accuracy and speed earn up to
  **3 stars**. Stars, best scores and unlocks are kept in `localStorage`.

## Run it

```
node serve.ts        # then open http://localhost:8080
```

Everything is static — no build step, no network calls, no libraries.
`game/index.html` loads the ES modules in `game/src/`: element painters,
case builders, game state, desk rendering, screens, input handling, and
sound effects synthesised with WebAudio.

For screenshots, `?shot=play|map|win|hint&seed=N` stages a frozen,
deterministic frame of each key moment.

MIT licensed — see [LICENSE](LICENSE).
