import { AudioManager } from "../engine/AudioManager";
import { InputManager } from "../engine/InputManager";
import { Loop } from "../engine/Loop";
import { clearCanvasPx, fitCanvas, setLogicalTransform } from "../engine/RenderUtil";
import { Storage } from "../engine/Storage";
import type { GameContext, GameId, IGame, Viewport } from "../engine/types";
import { BreakoutGame } from "../games/breakout/BreakoutGame";
import { BlocksGame } from "../games/blocks/BlocksGame";
import { PongGame } from "../games/pong/PongGame";
import { ShooterGame } from "../games/shooter/ShooterGame";
import { SnakeGame } from "../games/snake/SnakeGame";

type HudTargets = {
  credits: HTMLElement;
  game: HTMLElement;
  score: HTMLElement;
  highScore: HTMLElement;
};

type GameListItem = {
  id: GameId;
  title: string;
  tagline: string;
};

export type GameManagerDeps = {
  canvas: HTMLCanvasElement;
  hud: HudTargets;
  gameList: HTMLElement;
  controls: HTMLElement;
};

/**
 * GameManager hosts the core update/render loop and orchestrates menu/game states.
 * During the engine-core milestone it runs a menu/attract screen; later milestones
 * add per-game modules that plug into the same loop.
 */
export class GameManager {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly hud: HudTargets;
  private readonly listRoot: HTMLElement;
  private readonly controlsRoot: HTMLElement;

  private readonly games: GameListItem[] = [
    { id: "snake", title: "1) Snake", tagline: "Eat, grow, don't crash." },
    { id: "breakout", title: "2) Breakout", tagline: "Angle the ball, clear the wall." },
    { id: "shooter", title: "3) Space Shooter", tagline: "Dodge, shoot, survive waves." },
    { id: "blocks", title: "4) Falling Blocks", tagline: "Rotate, stack, clear lines." },
    { id: "pong", title: "5) Pong", tagline: "Classic rally, beat the CPU." },
  ];

  private selectedIdx = 0;
  private readonly input: InputManager;
  private readonly loop: Loop;
  private readonly storage: Storage;
  private readonly audio: AudioManager;
  private viewport: Viewport;
  private nowSeconds = 0;
  private hasFocusHint = true;
  private credits = 0;
  private phase: "menu" | "playing" | "paused" | "game_over" = "menu";
  private activeGameId: GameId | null = null;
  private activeGame: IGame | null = null;
  private readonly gameCache = new Map<GameId, IGame>();

  /**
   * @param deps Dependencies for DOM hookups.
   */
  public constructor(deps: GameManagerDeps) {
    this.canvas = deps.canvas;
    const ctx = this.canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D context unavailable");
    this.ctx = ctx;
    this.ctx.imageSmoothingEnabled = false;
    this.hud = deps.hud;
    this.listRoot = deps.gameList;
    this.controlsRoot = deps.controls;

    this.input = new InputManager();
    this.storage = new Storage("arcadeCabinetSim:v1");
    this.audio = new AudioManager();
    this.audio.setMuted(this.storage.getMuted());

    const { viewport } = fitCanvas(this.canvas, 320, 240);
    this.viewport = viewport;

    this.loop = new Loop(({ dtSeconds, nowSeconds }) => {
      this.nowSeconds = nowSeconds;
      this.step(dtSeconds);
      this.input.endFrame();
    });

    this.renderGameList();
    this.renderControls();
  }

  /**
   * Starts the manager loop and keyboard handling.
   */
  public start(): void {
    this.updateHud();
    window.addEventListener("mousedown", this.onAnyPointer, { passive: true });
    window.addEventListener("touchstart", this.onAnyPointer, { passive: true });
    this.input.attach();
    this.loop.start();
  }

  /**
   * Marks that the user has interacted, so we can hide the focus hint.
   */
  private readonly onAnyPointer = (): void => {
    this.hasFocusHint = false;
  };

  /**
   * Runs one frame of menu simulation + rendering.
   */
  private step(dtSeconds: number): void {
    void dtSeconds;
    // Dynamic fit each frame keeps it correct on resize without extra plumbing.
    const { viewport } = fitCanvas(this.canvas, 320, 240);
    this.viewport = viewport;

    const selected = this.games[this.selectedIdx];
    const selectedId: GameId = selected?.id ?? "snake";

    const gameCtx: GameContext = {
      input: this.input,
      storage: this.storage,
      audio: this.audio,
      viewport: this.viewport,
    };

    // Global keys (work everywhere)
    if (this.input.consumePressed("KeyC")) {
      this.credits += 1;
      this.audio.beep({ freqHz: 520, durationMs: 70, gain: 0.05, type: "square" });
    }

    if (this.input.consumePressed("Escape")) {
      if (this.phase !== "menu") this.audio.beep({ freqHz: 330, durationMs: 50, gain: 0.04, type: "square" });
      this.phase = "menu";
      this.activeGameId = null;
      this.activeGame = null;
    }

    if (this.input.consumePressed("KeyP")) {
      if (this.phase === "playing") {
        this.phase = "paused";
        this.audio.beep({ freqHz: 740, durationMs: 35, gain: 0.03, type: "square" });
      } else if (this.phase === "paused") {
        this.phase = "playing";
        this.audio.beep({ freqHz: 740, durationMs: 35, gain: 0.03, type: "square" });
      }
    }

    if (this.input.consumePressed("KeyR")) {
      if (this.phase === "playing" || this.phase === "paused" || this.phase === "game_over") {
        this.restartActiveGame(gameCtx);
        this.audio.beep({ freqHz: 880, durationMs: 45, gain: 0.04, type: "square" });
      }
    }

    // Menu input
    const prev = this.selectedIdx;
    if (this.phase === "menu") {
      if (this.input.consumePressed("ArrowUp")) this.selectedIdx = (this.selectedIdx + this.games.length - 1) % this.games.length;
      if (this.input.consumePressed("ArrowDown")) this.selectedIdx = (this.selectedIdx + 1) % this.games.length;
      if (this.input.consumePressed("Digit1")) this.selectedIdx = 0;
      if (this.input.consumePressed("Digit2")) this.selectedIdx = 1;
      if (this.input.consumePressed("Digit3")) this.selectedIdx = 2;
      if (this.input.consumePressed("Digit4")) this.selectedIdx = 3;
      if (this.input.consumePressed("Digit5")) this.selectedIdx = 4;

      if (this.input.consumePressed("Enter")) {
        this.startGame(selectedId, gameCtx);
        this.audio.beep({ freqHz: 990, durationMs: 60, gain: 0.05, type: "square" });
      }
    } else if (this.phase === "game_over") {
      if (this.input.consumePressed("Enter")) {
        this.restartActiveGame(gameCtx);
        this.audio.beep({ freqHz: 990, durationMs: 60, gain: 0.05, type: "square" });
      }
    }

    if (this.input.consumePressed("KeyM")) {
      const muted = !this.audio.isMuted();
      this.audio.setMuted(muted);
      this.storage.setMuted(muted);
      if (!muted) this.audio.beep({ freqHz: 880, durationMs: 55, gain: 0.05, type: "square" });
    }

    if (prev !== this.selectedIdx) {
      this.audio.beep({ freqHz: 660, durationMs: 40, gain: 0.04, type: "square" });
      this.renderGameList();
      this.renderControls();
    }

    clearCanvasPx(this.ctx, this.viewport, "#020308");
    setLogicalTransform(this.ctx, this.viewport);

    if (this.phase === "menu") {
      this.renderMenu(this.nowSeconds);
    } else {
      // Update game (unless paused)
      if (this.phase === "playing" && this.activeGame) {
        this.activeGame.update(dtSeconds, gameCtx);
      }

      if (this.activeGame) {
        this.activeGame.render({ ctx: this.ctx, viewport: this.viewport });
      }

      // Game-over transition + persistence
      if (this.phase === "playing" && this.activeGame && this.activeGame.isOver()) {
        this.phase = "game_over";
        const gid = this.activeGameId ?? selectedId;
        this.storage.setHighScoreIfBest(gid, this.activeGame.getScore());
        this.audio.beep({ freqHz: 240, durationMs: 120, gain: 0.05, type: "sawtooth" });
      }

      if (this.phase === "paused") this.renderPausedOverlay();
      if (this.phase === "game_over") this.renderGameOverOverlay();
    }

    // Keep HUD in sync (score changes during play)
    this.updateHud();
  }

  /**
   * Updates the right-side HUD cards.
   */
  private updateHud(): void {
    const g = this.games[this.selectedIdx];
    const selectedId = g?.id ?? "snake";
    const activeId = this.activeGameId ?? selectedId;
    const hudId = this.phase === "menu" ? selectedId : activeId;
    const score = this.phase === "menu" ? 0 : this.activeGame ? this.activeGame.getScore() : 0;

    this.hud.credits.textContent = String(this.credits).padStart(2, "0");
    this.hud.game.textContent = this.phase === "menu" ? "MENU" : activeId.toUpperCase();
    this.hud.score.textContent = String(score);
    this.hud.highScore.textContent = String(this.storage.getHighScore(hudId));
  }

  /**
   * Re-renders the right-side list of games with selection highlight and highscores.
   */
  private renderGameList(): void {
    this.listRoot.replaceChildren();
    for (let i = 0; i < this.games.length; i += 1) {
      const item = this.games[i]!;
      const el = document.createElement("div");
      el.className = "listItem" + (i === this.selectedIdx ? " listItemActive" : "");
      const title = document.createElement("div");
      title.className = "listItemTitle";
      title.textContent = item.title;
      const meta = document.createElement("div");
      meta.className = "listItemMeta";
      const hs = this.storage.getHighScore(item.id);
      meta.innerHTML = `${item.tagline}<br/>High: <span class="kbd">${hs}</span> · Start: <span class="kbd">Enter</span> · Mute: <span class="kbd">M</span>`;
      el.append(title, meta);
      this.listRoot.append(el);
    }
  }

  /**
   * Updates the "Selected Game" controls panel.
   */
  private renderControls(): void {
    const g = this.games[this.selectedIdx];
    const title = g ? g.title : "Selected Game";
    const game = g ? this.getGame(g.id) : null;
    const lines = game ? game.getControls() : [];
    const list = lines.map((s) => `<div>${escapeHtml(s)}</div>`).join("");
    this.controlsRoot.innerHTML = `
      <div class="listItemTitle">${title}</div>
      <div class="listItemMeta">${list || "Select a game to see its controls."}</div>
    `;
  }

  /**
   * Returns (and caches) a game instance for the given id.
   */
  private getGame(id: GameId): IGame {
    const existing = this.gameCache.get(id);
    if (existing) return existing;
    const game = this.createGame(id);
    game.reset();
    this.gameCache.set(id, game);
    return game;
  }

  private createGame(id: GameId): IGame {
    switch (id) {
      case "snake":
        return new SnakeGame();
      case "breakout":
        return new BreakoutGame();
      case "shooter":
        return new ShooterGame();
      case "blocks":
        return new BlocksGame();
      case "pong":
        return new PongGame();
    }
  }

  /**
   * Renders the attract/menu screen in logical resolution (320x240).
   */
  private renderMenu(t: number): void {
    const w = 320;
    const h = 240;
    const ctx = this.ctx;

    // Background glow
    const grd = ctx.createRadialGradient(w * 0.5, h * 0.4, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
    grd.addColorStop(0, "rgba(108,246,255,0.10)");
    grd.addColorStop(0.5, "rgba(255,59,212,0.05)");
    grd.addColorStop(1, "rgba(0,0,0,0.0)");
    ctx.fillStyle = "#020308";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, w, h);

    // Faux CRT vignette
    const vg = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.2, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.55)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);

    // Title
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "700 24px ui-monospace, Menlo, Monaco, Consolas, monospace";
    ctx.fillStyle = "rgba(231,235,255,0.95)";
    ctx.fillText("INSERT COIN", w / 2, h * 0.26);

    ctx.font = "600 14px ui-monospace, Menlo, Monaco, Consolas, monospace";
    ctx.fillStyle = "rgba(182,189,223,0.9)";
    ctx.fillText("Select a game on the right", w / 2, h * 0.36);

    // Blinking prompt
    const blink = 0.5 + 0.5 * Math.sin(t * 4.2);
    ctx.fillStyle = `rgba(108,246,255,${0.35 + 0.35 * blink})`;
    ctx.fillText("↑/↓ then Enter", w / 2, h * 0.44);

    const selected = this.games[this.selectedIdx];
    const selectedTitle = selected ? selected.title : "Select a game";
    const selectedHigh = selected ? this.storage.getHighScore(selected.id) : 0;
    ctx.font = "600 12px ui-monospace, Menlo, Monaco, Consolas, monospace";
    ctx.fillStyle = "rgba(182,189,223,0.92)";
    ctx.fillText(`${selectedTitle} · HIGH ${selectedHigh}`, w / 2, h * 0.58);

    const audioLabel = this.audio.isMuted() ? "MUTED" : "SOUND ON";
    ctx.fillStyle = "rgba(182,189,223,0.85)";
    ctx.fillText(`CREDITS ${String(this.credits).padStart(2, "0")} · M: ${audioLabel}`, w / 2, h * 0.66);

    if (this.hasFocusHint) {
      ctx.fillStyle = "rgba(255,204,102,0.9)";
      ctx.fillText("Click once to focus keyboard", w / 2, h * 0.84);
    }
  }

  private startGame(id: GameId, ctx: GameContext): void {
    void ctx;
    if (this.credits > 0) this.credits -= 1;
    this.activeGameId = id;
    this.activeGame = this.getGame(id);
    this.activeGame.reset();
    this.phase = "playing";
  }

  private restartActiveGame(ctx: GameContext): void {
    void ctx;
    const id = this.activeGameId ?? this.games[this.selectedIdx]?.id ?? "snake";
    this.activeGameId = id;
    this.activeGame = this.getGame(id);
    this.activeGame.reset();
    this.phase = "playing";
  }

  private renderPausedOverlay(): void {
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(0, 0, 320, 240);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 18px ui-monospace, Menlo, Monaco, Consolas, monospace";
    ctx.fillStyle = "rgba(255,204,102,0.95)";
    ctx.fillText("PAUSED", 160, 108);
    ctx.font = "600 12px ui-monospace, Menlo, Monaco, Consolas, monospace";
    ctx.fillStyle = "rgba(231,235,255,0.9)";
    ctx.fillText("Press P to resume · Esc for menu", 160, 132);
  }

  private renderGameOverOverlay(): void {
    const ctx = this.ctx;
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(0, 0, 320, 240);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "800 18px ui-monospace, Menlo, Monaco, Consolas, monospace";
    ctx.fillStyle = "rgba(255,204,102,0.95)";
    const title = this.activeGame?.getGameOverTitle?.() ?? "GAME OVER";
    ctx.fillText(title, 160, 108);
    ctx.font = "600 12px ui-monospace, Menlo, Monaco, Consolas, monospace";
    ctx.fillStyle = "rgba(231,235,255,0.9)";
    ctx.fillText("Enter: restart · Esc: menu", 160, 132);
  }
}

function escapeHtml(s: string): string {
  return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}


