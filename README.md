# best-card-game-20261218

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/shin9898/best-card-game-20261218/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/shin9898/best-card-game-20261218/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Lanternfall: a duel of four lights.** An original card duel that runs offline in a desktop browser
from its own static files. You and Mirelle, Warden of the Ash Lantern, each keep a lantern of 30 Flame
and a deck of 32 cards: four suits (Sun, Moon, Thorn, Tide) valued 1 to 8.

- Each turn the leader lays a **volley** face up: one card, a **Chord** (two cards of one suit) or a
  **Twin** (two cards of one value, +2 power). The other keeper answers with a volley of their own.
- Suits sit on a wheel: Sun › Thorn › Tide › Moon › Sun. A volley holding a suit that beats one in the
  other volley gets **Edge** (+3 power).
- The stronger volley wins and burns the difference off the loser's Flame, then fires the effect of every
  suit in it: **Sun** Flare (+2 damage), **Moon** Wax (heal 2), **Thorn** Snare (the loser discards a
  random card), **Tide** Swell (draw 1). A Twin of two suits fires both.
- Ties scorch both lanterns by 1. Each keeper draws 1 card a turn (3 when the hand is empty), so every
  Chord spent now is a card missing later. Put out the other lantern to win.

Mirelle reasons over the cards you have not played yet and answers to win cheaply; when she leads, her
suits show what she threatens, and the wheel shows what would beat her.

Controls: mouse (click cards, then **Play**), or keyboard (`1`–`8` or arrows + `↑` to pick, `Enter` to play,
`Esc` to clear, `M` to mute). Sounds are synthesised in the browser; all art is drawn with canvas paths.

## Run it

```sh
# play: open game/index.html in Chrome, or serve it
node serve.ts            # then open http://localhost:8080
# hand in: copies game/ and screenshots/ and writes dossier.json
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# screenshots (macOS, headless Chrome): title, duel, victory, defeat
sh tools/screenshots.sh
```

`game/index.html?shot=title|play|win|loss&seed=N` opens a screen directly for screenshots; it plays real
duels with the game's own rules and opponent to reach it.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
