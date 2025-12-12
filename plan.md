# Arcade cabinet web simulator (Vite + TS, 5 keyboard games)

### Goals

- **Single web page** that looks like an **arcade machine** (marquee, bezel, CRT-like screen, neon accents), responsive and visually polished.
- **Five playable mini-games**: Snake, Breakout, Space Shooter, Falling Blocks (Tetris-like), Pong.
- **Keyboard-only**: menu navigation, starting games, gameplay, pause/restart, and returning to menu.
- **Consistent UX**: unified HUD (score, high score, credits), unified pause/controls overlay, and an “attract mode” idle screen.

### Tech choices (based on your answers)

- **Framework-free** UI with **Vite vanilla TypeScript**.
- Rendering via **HTML5 canvas** (pixel-crisp scaling via CSS).
- Persist highscores/settings using **localStorage**.
- TypeScript with **strict typing** and **JSDoc comments** for created functions/classes.

### Proposed UX / controls (consistent across games)

- **Global**: `Enter` start/confirm, `Esc` back to menu, `P` pause, `R` restart, `M` mute/unmute (optional), `1-5` quick-select game from menu.
- **Movement**: default to **Arrow keys** (and support `WASD` as alias where it makes sense).
- Each game shows a small **Controls** panel in the cabinet UI.

### Architecture

- **AppShell** renders cabinet UI (marquee, screen, side panel), manages focus + keyboard capture.
- **GameManager** owns the active game, handles switching, pause, restart, and highscore persistence.
- **Engine** provides:
  - `InputManager` (key state, edge-triggered presses, prevent page scroll)
  - `Clock` (delta time)
  - `AudioManager` (optional simple WebAudio bleep bloop; toggleable)
  - `Renderer` helpers for crisp pixel scaling & HUD text
- **Games** are modules implementing a shared `IGame` interface (`init/update/render/handleInput/dispose`).
```mermaid
flowchart TD
  App[AppShell] --> GM[GameManager]
  GM --> Loop[MainLoop]
  Loop --> Input[InputManager]
  Loop --> ActiveGame[IGame_Active]
  ActiveGame --> Canvas[Canvas2D]
  GM --> Storage[LocalStorage_HighScores]
  GM --> UI[HUD_ControlsOverlay]
```


### Files to add (new project)

- Vite/TS scaffold:
  - [`package.json`](package.json)
  - [`vite.config.ts`](vite.config.ts)
  - [`tsconfig.json`](tsconfig.json)
  - [`index.html`](index.html)
- App + styling:
  - [`src/main.ts`](src/main.ts) (boot + attach AppShell)
  - [`src/app/AppShell.ts`](src/app/AppShell.ts)
  - [`src/app/GameManager.ts`](src/app/GameManager.ts)
  - [`src/styles.css`](src/styles.css) (cabinet theme, CRT effect, layout)
- Shared engine:
  - [`src/engine/types.ts`](src/engine/types.ts) (`IGame`, `GameContext`, etc.)
  - [`src/engine/InputManager.ts`](src/engine/InputManager.ts)
  - [`src/engine/Loop.ts`](src/engine/Loop.ts)
  - [`src/engine/Storage.ts`](src/engine/Storage.ts)
  - [`src/engine/RenderUtil.ts`](src/engine/RenderUtil.ts)
  - [`src/engine/AudioManager.ts`](src/engine/AudioManager.ts) (optional)
- Games:
  - [`src/games/snake/SnakeGame.ts`](src/games/snake/SnakeGame.ts)
  - [`src/games/breakout/BreakoutGame.ts`](src/games/breakout/BreakoutGame.ts)
  - [`src/games/shooter/ShooterGame.ts`](src/games/shooter/ShooterGame.ts)
  - [`src/games/blocks/BlocksGame.ts`](src/games/blocks/BlocksGame.ts)
  - [`src/games/pong/PongGame.ts`](src/games/pong/PongGame.ts)
- Docs:
  - [`README.md`](README.md) (how to run, keybindings, game list)

### Implementation steps

1. **Scaffold Vite vanilla TypeScript** and wire `index.html` to mount a cabinet layout with a centered “screen” area containing a canvas.
2. Build the **Engine** (`Loop`, `InputManager`, `Storage`, rendering helpers) and a **GameManager** that can switch games and show the HUD/overlays.
3. Implement the **Menu/Attract mode**:

   - animated title + quick instructions
   - keyboard navigation + `1-5` selection
   - credits counter (purely cosmetic) and per-game high score display

4. Implement the **five games** behind the shared interface:

   - **Snake** (grid movement, food, wrap toggle off by default)
   - **Breakout** (paddle, ball, bricks, lives)
   - **Space Shooter** (move + shoot, enemy waves, collisions)
   - **Falling Blocks** (7 tetrominoes, rotation, line clears, level speed)
   - **Pong** (player vs CPU, difficulty ramp)

5. Polish:

   - cabinet/CRT visuals, pixel scaling, screen shake/flash effects
   - optional sound with mute toggle
   - ensure keyboard focus, prevent scrolling, handle resize

### Acceptance criteria

- Running `npm run dev` opens a page where you can **navigate the menu and play all 5 games using only the keyboard**.
- `Esc` always returns to menu; `P` pauses; `R` restarts.
- The page is **visually cohesive** (arcade cabinet theme) and looks good at common viewport sizes.
- High scores persist per game via localStorage.