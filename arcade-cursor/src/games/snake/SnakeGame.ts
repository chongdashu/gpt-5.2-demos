import type { GameContext, GameRenderArgs, IGame } from "../../engine/types";

type Vec2i = { x: number; y: number };

/**
 * Snake: 20x15 grid at 16px cells (fits 320x240 perfectly).
 */
export class SnakeGame implements IGame {
  public readonly id = "snake" as const;
  public readonly name = "Snake";

  private readonly gridW = 20;
  private readonly gridH = 15;
  private readonly cell = 16;

  private snake: Vec2i[] = [];
  private dir: Vec2i = { x: 1, y: 0 };
  private queuedDir: Vec2i | null = null;
  private food: Vec2i = { x: 10, y: 7 };
  private over = false;
  private moveAcc = 0;
  private stepSeconds = 0.095;

  /**
   * Returns per-game controls (global controls like Esc/P/R are shown elsewhere).
   */
  public getControls(): string[] {
    return ["Move: Arrows / WASD"];
  }

  /**
   * Resets snake state to a new run.
   */
  public reset(): void {
    this.over = false;
    this.moveAcc = 0;
    this.stepSeconds = 0.095;
    const start: Vec2i = { x: 6, y: 7 };
    this.snake = [
      { x: start.x + 3, y: start.y },
      { x: start.x + 2, y: start.y },
      { x: start.x + 1, y: start.y },
      { x: start.x + 0, y: start.y },
    ];
    this.dir = { x: 1, y: 0 };
    this.queuedDir = null;
    this.food = { x: 14, y: 7 };
  }

  /**
   * Advances simulation by dtSeconds.
   */
  public update(dtSeconds: number, ctx: GameContext): void {
    if (this.over) return;

    const nextDir = this.readDir(ctx);
    if (nextDir) this.queuedDir = nextDir;

    this.moveAcc += dtSeconds;
    while (this.moveAcc >= this.stepSeconds && !this.over) {
      this.moveAcc -= this.stepSeconds;
      this.step(ctx);
    }
  }

  /**
   * Renders the game in logical coordinates.
   */
  public render(args: GameRenderArgs): void {
    const { ctx } = args;
    ctx.fillStyle = "#020308";
    ctx.fillRect(0, 0, 320, 240);

    // Subtle grid
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.gridW; x += 1) {
      ctx.beginPath();
      ctx.moveTo(x * this.cell + 0.5, 0);
      ctx.lineTo(x * this.cell + 0.5, this.gridH * this.cell);
      ctx.stroke();
    }
    for (let y = 0; y <= this.gridH; y += 1) {
      ctx.beginPath();
      ctx.moveTo(0, y * this.cell + 0.5);
      ctx.lineTo(this.gridW * this.cell, y * this.cell + 0.5);
      ctx.stroke();
    }

    // Food
    ctx.fillStyle = "rgba(255,59,212,0.95)";
    ctx.fillRect(this.food.x * this.cell + 3, this.food.y * this.cell + 3, this.cell - 6, this.cell - 6);

    // Snake
    for (let i = 0; i < this.snake.length; i += 1) {
      const s = this.snake[i]!;
      const t = i / Math.max(1, this.snake.length - 1);
      ctx.fillStyle = `rgba(${Math.floor(146 + 30 * (1 - t))},255,${Math.floor(108 + 30 * t)},0.95)`;
      ctx.fillRect(s.x * this.cell + 1, s.y * this.cell + 1, this.cell - 2, this.cell - 2);
    }

    // Top HUD
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = "700 12px ui-monospace, Menlo, Monaco, Consolas, monospace";
    ctx.fillStyle = "rgba(231,235,255,0.92)";
    ctx.fillText(`SCORE ${this.getScore()}`, 6, 6);
  }

  /**
   * Returns current score.
   */
  public getScore(): number {
    return Math.max(0, this.snake.length - 4);
  }

  /**
   * Whether the run is over.
   */
  public isOver(): boolean {
    return this.over;
  }

  private readDir(ctx: GameContext): Vec2i | null {
    const i = ctx.input;
    const up = i.wasPressed("ArrowUp") || i.wasPressed("KeyW");
    const down = i.wasPressed("ArrowDown") || i.wasPressed("KeyS");
    const left = i.wasPressed("ArrowLeft") || i.wasPressed("KeyA");
    const right = i.wasPressed("ArrowRight") || i.wasPressed("KeyD");

    if (up) return { x: 0, y: -1 };
    if (down) return { x: 0, y: 1 };
    if (left) return { x: -1, y: 0 };
    if (right) return { x: 1, y: 0 };
    return null;
  }

  private step(ctx: GameContext): void {
    if (this.queuedDir && !this.isOpposite(this.queuedDir, this.dir)) {
      this.dir = this.queuedDir;
    }
    this.queuedDir = null;

    const head = this.snake[0]!;
    const next = { x: head.x + this.dir.x, y: head.y + this.dir.y };
    if (next.x < 0 || next.x >= this.gridW || next.y < 0 || next.y >= this.gridH) {
      this.over = true;
      ctx.audio.beep({ freqHz: 180, durationMs: 120, gain: 0.06, type: "sawtooth" });
      return;
    }
    if (this.snake.some((s) => s.x === next.x && s.y === next.y)) {
      this.over = true;
      ctx.audio.beep({ freqHz: 160, durationMs: 140, gain: 0.06, type: "sawtooth" });
      return;
    }

    this.snake.unshift(next);
    const ate = next.x === this.food.x && next.y === this.food.y;
    if (!ate) {
      this.snake.pop();
    } else {
      ctx.audio.beep({ freqHz: 880, durationMs: 50, gain: 0.05, type: "square" });
      this.spawnFood(ctx);
      // Slight speedup as you grow
      this.stepSeconds = Math.max(0.055, 0.095 - this.getScore() * 0.0012);
    }
  }

  private spawnFood(ctx: GameContext): void {
    for (let tries = 0; tries < 200; tries += 1) {
      const x = Math.floor(Math.random() * this.gridW);
      const y = Math.floor(Math.random() * this.gridH);
      if (!this.snake.some((s) => s.x === x && s.y === y)) {
        this.food = { x, y };
        return;
      }
    }
    // Fallback: rare case; keep existing food.
    void ctx;
  }

  private isOpposite(a: Vec2i, b: Vec2i): boolean {
    return a.x === -b.x && a.y === -b.y;
  }
}


