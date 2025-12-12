import type { InputManager } from "./InputManager";
import type { Storage } from "./Storage";
import type { AudioManager } from "./AudioManager";

export type GameId = "snake" | "breakout" | "shooter" | "blocks" | "pong";

export type GamePhase = "menu" | "playing" | "paused" | "game_over";

export type Viewport = {
  logicalWidth: number;
  logicalHeight: number;
  canvasWidthPx: number;
  canvasHeightPx: number;
  dpr: number;
  scale: number;
  offsetXPx: number;
  offsetYPx: number;
};

export type GameContext = {
  input: InputManager;
  storage: Storage;
  audio: AudioManager;
  viewport: Viewport;
};

export type GameRenderArgs = {
  ctx: CanvasRenderingContext2D;
  viewport: Viewport;
};

/**
 * IGame is the common interface for all mini-games.
 * Games are updated and rendered at the manager's cadence and must not
 * register global event listeners on their own.
 */
export interface IGame {
  id: GameId;
  name: string;

  /**
   * Returns a short list of control hints to show in the cabinet UI.
   */
  getControls(): string[];

  /**
   * Resets game state to a fresh run.
   */
  reset(): void;

  /**
   * Advances game simulation by dt seconds.
   */
  update(dtSeconds: number, ctx: GameContext): void;

  /**
   * Draws the current frame. The render args include the viewport used
   * to fit the logical resolution into the actual canvas.
   */
  render(args: GameRenderArgs): void;

  /**
   * Current score (for HUD + highscores).
   */
  getScore(): number;

  /**
   * Whether the run has ended. The manager will surface a game-over overlay.
   */
  isOver(): boolean;

  /**
   * Optional title used in the unified game-over overlay (e.g. "YOU WIN").
   */
  getGameOverTitle?(): string;
}


