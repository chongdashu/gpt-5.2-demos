import type { GameContext, GameRenderArgs, IGame } from "../../engine/types";

type Ball = { x: number; y: number; vx: number; vy: number; stuck: boolean };
type Brick = { x: number; y: number; w: number; h: number; alive: boolean; color: string };

/**
 * Breakout / brick breaker: move paddle, launch ball, clear bricks.
 */
export class BreakoutGame implements IGame {
  public readonly id = "breakout" as const;
  public readonly name = "Breakout";

  private paddleX = 160;
  private paddleW = 62;
  private readonly paddleH = 10;
  private readonly paddleY = 226;

  private readonly ballR = 4;
  private ball: Ball = { x: 160, y: 210, vx: 110, vy: -130, stuck: true };

  private bricks: Brick[] = [];
  private lives = 3;
  private score = 0;
  private over = false;

  /**
   * Per-game control hints.
   */
  public getControls(): string[] {
    return ["Move: ←/→", "Launch: Space"];
  }

  /**
   * Resets game state to a new run.
   */
  public reset(): void {
    this.paddleX = 160;
    this.lives = 3;
    this.score = 0;
    this.over = false;
    this.ball = { x: 160, y: 210, vx: 120, vy: -140, stuck: true };
    this.buildBricks();
  }

  /**
   * Advances simulation by dtSeconds.
   */
  public update(dtSeconds: number, ctx: GameContext): void {
    if (this.over) return;

    // Paddle
    const left = ctx.input.isDown("ArrowLeft") || ctx.input.isDown("KeyA");
    const right = ctx.input.isDown("ArrowRight") || ctx.input.isDown("KeyD");
    const speed = 220;
    if (left) this.paddleX -= speed * dtSeconds;
    if (right) this.paddleX += speed * dtSeconds;
    this.paddleX = clamp(this.paddleX, this.paddleW / 2 + 6, 320 - this.paddleW / 2 - 6);

    // Launch
    if (this.ball.stuck) {
      this.ball.x = this.paddleX;
      this.ball.y = this.paddleY - 12;
      if (ctx.input.consumePressed("Space")) {
        this.ball.stuck = false;
        ctx.audio.beep({ freqHz: 840, durationMs: 45, gain: 0.05, type: "square" });
      }
      return;
    }

    // Move ball
    this.ball.x += this.ball.vx * dtSeconds;
    this.ball.y += this.ball.vy * dtSeconds;

    // Walls
    if (this.ball.x - this.ballR < 0) {
      this.ball.x = this.ballR;
      this.ball.vx = Math.abs(this.ball.vx);
      ctx.audio.beep({ freqHz: 520, durationMs: 18, gain: 0.03, type: "square" });
    }
    if (this.ball.x + this.ballR > 320) {
      this.ball.x = 320 - this.ballR;
      this.ball.vx = -Math.abs(this.ball.vx);
      ctx.audio.beep({ freqHz: 520, durationMs: 18, gain: 0.03, type: "square" });
    }
    if (this.ball.y - this.ballR < 0) {
      this.ball.y = this.ballR;
      this.ball.vy = Math.abs(this.ball.vy);
      ctx.audio.beep({ freqHz: 520, durationMs: 18, gain: 0.03, type: "square" });
    }

    // Paddle collision (simple)
    const paddleLeft = this.paddleX - this.paddleW / 2;
    const paddleTop = this.paddleY;
    const paddleRight = this.paddleX + this.paddleW / 2;
    const paddleBottom = this.paddleY + this.paddleH;
    if (
      this.ball.vy > 0 &&
      this.ball.x + this.ballR > paddleLeft &&
      this.ball.x - this.ballR < paddleRight &&
      this.ball.y + this.ballR > paddleTop &&
      this.ball.y - this.ballR < paddleBottom
    ) {
      this.ball.y = paddleTop - this.ballR - 0.01;
      const hit = (this.ball.x - this.paddleX) / (this.paddleW / 2);
      const speed0 = Math.hypot(this.ball.vx, this.ball.vy);
      const angle = (-Math.PI / 2) + hit * (Math.PI / 3);
      this.ball.vx = Math.cos(angle) * speed0;
      this.ball.vy = Math.sin(angle) * speed0;
      // Ensure upward
      if (this.ball.vy > -40) this.ball.vy = -Math.max(60, Math.abs(this.ball.vy));
      ctx.audio.beep({ freqHz: 740, durationMs: 22, gain: 0.04, type: "square" });
    }

    // Brick collisions
    for (const b of this.bricks) {
      if (!b.alive) continue;
      if (circleAabb(this.ball.x, this.ball.y, this.ballR, b.x, b.y, b.w, b.h)) {
        b.alive = false;
        this.score += 10;
        ctx.audio.beep({ freqHz: 920, durationMs: 25, gain: 0.04, type: "square" });

        // Reflect: choose axis based on smallest overlap
        const cx = clamp(this.ball.x, b.x, b.x + b.w);
        const cy = clamp(this.ball.y, b.y, b.y + b.h);
        const dx = this.ball.x - cx;
        const dy = this.ball.y - cy;
        if (Math.abs(dx) > Math.abs(dy)) this.ball.vx *= -1;
        else this.ball.vy *= -1;
        break;
      }
    }

    // Win
    if (this.bricks.every((b) => !b.alive)) {
      this.over = true;
      ctx.audio.beep({ freqHz: 1200, durationMs: 120, gain: 0.05, type: "square" });
    }

    // Miss
    if (this.ball.y - this.ballR > 240) {
      this.lives -= 1;
      ctx.audio.beep({ freqHz: 200, durationMs: 120, gain: 0.06, type: "sawtooth" });
      if (this.lives <= 0) {
        this.over = true;
      } else {
        this.ball.stuck = true;
        this.ball.vx = 120 * (Math.random() < 0.5 ? -1 : 1);
        this.ball.vy = -140;
      }
    }
  }

  /**
   * Draws the game frame.
   */
  public render(args: GameRenderArgs): void {
    const { ctx } = args;
    ctx.fillStyle = "#020308";
    ctx.fillRect(0, 0, 320, 240);

    // Bricks
    for (const b of this.bricks) {
      if (!b.alive) continue;
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x + 1, b.y + 1, b.w - 2, b.h - 2);
    }

    // Paddle
    ctx.fillStyle = "rgba(108,246,255,0.9)";
    ctx.fillRect(this.paddleX - this.paddleW / 2, this.paddleY, this.paddleW, this.paddleH);

    // Ball
    ctx.fillStyle = "rgba(231,235,255,0.95)";
    ctx.beginPath();
    ctx.arc(this.ball.x, this.ball.y, this.ballR, 0, Math.PI * 2);
    ctx.fill();

    // HUD
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = "700 12px ui-monospace, Menlo, Monaco, Consolas, monospace";
    ctx.fillStyle = "rgba(231,235,255,0.92)";
    ctx.fillText(`SCORE ${this.score}`, 6, 6);
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(182,189,223,0.9)";
    ctx.fillText(`LIVES ${this.lives}`, 320 - 6, 6);

    if (this.ball.stuck && !this.over) {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "700 12px ui-monospace, Menlo, Monaco, Consolas, monospace";
      ctx.fillStyle = "rgba(255,204,102,0.9)";
      ctx.fillText("SPACE TO LAUNCH", 160, 140);
    }
  }

  /**
   * Returns current score.
   */
  public getScore(): number {
    return this.score;
  }

  /**
   * Whether the run is over.
   */
  public isOver(): boolean {
    return this.over;
  }

  private buildBricks(): void {
    const cols = 10;
    const rows = 6;
    const pad = 6;
    const top = 28;
    const brickW = Math.floor((320 - pad * 2) / cols);
    const brickH = 12;
    const colors = ["rgba(108,246,255,0.9)", "rgba(255,59,212,0.85)", "rgba(146,255,108,0.85)"];
    const bricks: Brick[] = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        bricks.push({
          x: pad + c * brickW,
          y: top + r * (brickH + 3),
          w: brickW - 2,
          h: brickH,
          alive: true,
          color: colors[(r + c) % colors.length]!,
        });
      }
    }
    this.bricks = bricks;
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function circleAabb(cx: number, cy: number, r: number, x: number, y: number, w: number, h: number): boolean {
  const px = clamp(cx, x, x + w);
  const py = clamp(cy, y, y + h);
  const dx = cx - px;
  const dy = cy - py;
  return dx * dx + dy * dy <= r * r;
}


