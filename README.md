# Skate Flow

A free 3D arcade skateboarding game that runs in your browser. Grind cables and handrails, jump across rooftops, and link the whole map into one combo.

**[Play Skate Flow](https://skate.fabiankuypers.com/)** · [About the game](https://skate.fabiankuypers.com/skate-game.html) · [Skate-Spiel auf Deutsch](https://skate.fabiankuypers.com/skate-spiel.html)

![Skate Flow rooftop map with a grind rail](public/bild/vorschau.jpg)

- 13 maps, from Los Angeles rooftops to Bali and a tower of floating islands
- Grinds, manuals, reverts, lip tricks, wallrides and vert transfers that all keep one combo alive
- Launchers and portals that always lead to the next rail
- Free skate, two-minute score runs, tournaments and a story with missions
- English and German, keyboard or controller, no download and no sign-up

## Controls

| Action | Keyboard |
|---|---|
| Build speed, then jump | Hold Space, then release |
| Flip trick | C |
| Grind, wallride, lip trick | V |
| Grab | B |
| Steer and balance | Arrow keys |
| Manual | Up, then Down before landing |
| Step off the board | X |

You need a computer. The game does not run on phones or tablets.

## Run it locally

Requires Node 24.

```sh
npm ci
npm run dev
```

`npm test` runs the test suite, `npm run build` writes the static site to `dist/`.

The story films and voice recordings are not in this repository. Everything else works without them, and you can watch them in the [live version](https://skate.fabiankuypers.com/).

## How it is built

TypeScript, Three.js and Vite. The skating runs in a deterministic simulation at 120 ticks per second (`src/flow`), so tests can ride every line of every map and check that rails are solid, landings work and launchers reach the next rail. Maps live in `src/levels`, rendering in `src/look` and `src/render`. Most code comments are in German.

## License and credits

The code is under the [MIT License](LICENSE). Skate Flow started from [Code Skater](https://github.com/thechyeahhh/code-skater) by TheChyeahhh, also MIT.

Textures, sounds, music and character parts come from CC0 sources, listed in [public/CREDITS.md](public/CREDITS.md). The fonts Anton and Barlow Condensed use the SIL Open Font License.
