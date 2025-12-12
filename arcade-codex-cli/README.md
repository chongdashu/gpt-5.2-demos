# GPT‑5.2 Arcade Machine

A self‑contained, keyboard‑only arcade cabinet simulator with four mini games:

- **Neon Snake**
- **Pong Duel**
- **Star Blaster**
- **Breakout Remix**

## Run it

No build step required.

1. Open `index.html` in any modern browser, **or**
2. Serve locally:

```sh
python3 -m http.server
```

Then visit `http://localhost:8000`.

## Controls

**Menu**

- `↑/↓` or `W/S`: choose game
- `Enter`: start
- `1–4`: quick start a game

**In‑game**

- `↑/↓/←/→` or `WASD`: move
- `Space`: action / shoot / launch
- `P`: pause
- `Esc`: back to menu

High scores save per game in localStorage.

