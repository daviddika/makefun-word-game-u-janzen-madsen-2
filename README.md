# LEXIFALL

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/daviddika/makefun-word-game-u-janzen-madsen-2/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/daviddika/makefun-word-game-u-janzen-madsen-2/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A word-chain avalanche game. Letter tiles rain onto a 7×9 board; forge words from
them before they cross the danger row. Every word you forge must start with the
last letter of the word before it, so each chain is a race against both the falling
tiles and your own vocabulary.

## The twist

Tiles never stop falling. Forging a word clears its tiles and buys breathing room,
but the board refills immediately, faster as you climb. A word is only legal if it
chains from the previous one, so long words are worth more than quick ones — and a
dead end (no word starts with the letter you need) can sink a run.

## Modes

- **Tower** — climb 10 floors. Each floor has a score target; clear it to advance.
  The fall speeds up every floor.
- **Blitz** — a timed run. Forge as much as you can before the clock runs out;
  the last ten seconds tick down out loud.
- **Zen** — no clock, no lives. Practice chains and chase a high score.

## Systems

- **Forge** — select tiles by clicking them or typing their letters, then press
  Enter to forge. Longer words and rarer letters score more, and words matching
  the floor's theme earn a bonus.
- **Chain rule** — after the first word, each word must begin with the last
  letter of the previous word. The chain counter tracks your longest run.
- **Avalanche** — tiles fall in real time. Any tile that settles on or past the
  danger row costs a life; lose them all and the run ends.
- **Runes** — four rune slots (keys 1–4) holding one-use powers that can dig a
  run out of trouble when the board turns against you.
- **Floors and achievements** — ten floors with rising targets, plus achievements
  for chains, comebacks and big words, tracked across runs.
- **Vault** — unlockable colour palettes for the board, kept in the vault screen.
- **Sound** — synthesized effects and a light music loop, with M to mute.

## How to run

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network:
the game is plain static files under `game/`, rendered on canvas with system
fonts only.

Screenshots are staged deterministically with `?shot=start|howto|play|end`
(optionally `&seed=N`); see `shots.json`.

## Controls

| Input | Action |
| --- | --- |
| Click a tile / type a letter | Select that tile |
| Enter | Forge the selected word |
| Backspace | Remove the last selected letter |
| Click Forge / Clear | Forge the word / clear the selection |
| 1–4 or click a rune | Use a rune |
| Space | Start a run, continue, or play again |
| Esc or P | Pause / resume |
| H | How to play (from the title screen) |
| M | Mute / unmute |
| Esc | Back (from How to play or the vault) |

## Credits

Word list: [dwyl/english-words](https://github.com/dwyl/english-words)
(`words_alpha.txt`), filtered to 3–9 letters.

## License

MIT — see [LICENSE](LICENSE).
