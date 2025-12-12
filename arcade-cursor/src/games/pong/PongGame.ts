import type { GameContext, GameRenderArgs, IGame } from "../../engine/types";

type Paddle = { x: number; y: number; w: number; h: number };
type Ball = { x: number; y: number; vx: number; vy: number; r: number };

/**
 * Pong (single-player): keep the ball in play on the left side.
 * Score increments when you successfully hit the ball with your paddle.
 */
export class PongGame implements IGame {
  public readonly id = "pong" as const;
  public readonly name = "Pong";

  private player: Paddle = { x: 22, y: 120, w: 6, h: 44 };
  private cpu: Paddle = { x: 320 - 22, y: 120, w: 6, h: 44 };
  private ball: Ball = { x: 160, y: 120, vx: 140, vy: 70, r: 4 };

  private score = 0;
  private over = false;

  /**
   * Per-game controls.
   */
  public getControls(): string[] {
    return ["Move: ↑/↓"];
  }

  /**
   * Resets to a new run.
   */
  public reset(): void {
    this.player.y = 120;
    this.cpu.y = 120;
    this.score = 0;
    this.over = false;
    this.serve(1);
  }

  /**
   * Advances simulation.
   */
  public update(dtSeconds: number, ctx: GameContext): void {
    if (this.over) return;

    const up = ctx.input.isDown("ArrowUp") || ctx.input.isDown("KeyW");
    const down = ctx.input.isDown("ArrowDown") || ctx.input.isDown("KeyS");
    const speed = 190;
    if (up) this.player.y -= speed * dtSeconds;
    if (down) this.player.y += speed * dtSeconds;
    this.player.y = clamp(this.player.y, this.player.h / 2, 240 - this.player.h / 2);

    // CPU tracks ball with slight lag
    const cpuSpeed = 155;
    const target = this.ball.y + this.ball.vy * 0.10;
    const dy = target - this.cpu.y;
    this.cpu.y += clamp(dy, -cpuSpeed * dtSeconds, cpuSpeed * dtSeconds);
    this.cpu.y = clamp(this.cpu.y, this.cpu.h / 2, 240 - this.cpu.h / 2);

    // Move ball
    this.ball.x += this.ball.vx * dtSeconds;
    this.ball.y += this.ball.vy * dtSeconds;

    // Top/bottom walls
    if (this.ball.y - this.ball.r < 0) {
      this.ball.y = this.ball.r;
      this.ball.vy = Math.abs(this.ball.vy);
      ctx.audio.beep({ freqHz: 520, durationMs: 18, gain: 0.03, type: "square" });
    }
    if (this.ball.y + this.ball.r > 240) {
      this.ball.y = 240 - this.ball.r;
      this.ball.vy = -Math.abs(this.ball.vy);
      ctx.audio.beep({ freqHz: 520, durationMs: 18, gain: 0.03, type: "square" });
    }

    // Paddle collisions
    if (this.ball.vx < 0 && circleHitsPaddle(this.ball, this.player)) {
      this.ball.x = this.player.x + this.player.w / 2 + this.ball.r + 0.01;
      this.ball.vx = Math.abs(this.ball.vx) * 1.03;
      const off = (this.ball.y - this.player.y) / (this.player.h / 2);
      this.ball.vy += off * 80;
      this.score += 1;
      ctx.audio.beep({ freqHz: 820, durationMs: 25, gain: 0.04, type: "square" });
    }

    if (this.ball.vx > 0 && circleHitsPaddle(this.ball, this.cpu)) {
      this.ball.x = this.cpu.x - this.cpu.w / 2 - this.ball.r - 0.01;
      this.ball.vx = -Math.abs(this.ball.vx) * 1.01;
      const off = (this.ball.y - this.cpu.y) / (this.cpu.h / 2);
      this.ball.vy += off * 60;
      ctx.audio.beep({ freqHz: 620, durationMs: 20, gain: 0.03, type: "square" });
    }

    // Miss left => game over
    if (this.ball.x + this.ball.r < 0) {
      this.over = true;
      ctx.audio.beep({ freqHz: 170, durationMs: 140, gain: 0.06, type: "sawtooth" });
    }

    // Pass right => you score a point and serve again
    if (this.ball.x - this.ball.r > 320) {
      this.score += 5;
      ctx.audio.beep({ freqHz: 1040, durationMs: 40, gain: 0.05, type: "square" });
      this.serve(1);
    }

    // Clamp velocity
    this.ball.vx = clamp(this.ball.vx, -320, 320);
    this.ball.vy = clamp(this.ball.vy, -260, 260);
  }

  /**
   * Renders the game.
   */
  public render(args: GameRenderArgs): void {
    const { ctx } = args;
    ctx.fillStyle = "#020308";
    ctx.fillRect(0, 0, 320, 240);

    // Midline
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(160.5, 0);
    ctx.lineTo(160.5, 240);
    ctx.stroke();
    ctx.setLineDash([]);

    // Paddles
    ctx.fillStyle = "rgba(108,246,255,0.85)";
    ctx.fillRect(this.player.x - this.player.w / 2, this.player.y - this.player.h / 2, this.player.w, this.player.h);
    ctx.fillStyle = "rgba(255,59,212,0.75)";
    ctx.fillRect(this.cpu.x - this.cpu.w / 2, this.cpu.y - this.cpu.h / 2, this.cpu.w, this.cpu.h);

    // Ball
    ctx.fillStyle = "rgba(231,235,255,0.95)";
    ctx.beginPath();
    ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2);
    ctx.fill();

    // HUD
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = "700 12px ui-monospace, Menlo, Monaco, Consolas, monospace";
    ctx.fillStyle = "rgba(231,235,255,0.92)";
    ctx.fillText(`SCORE ${this.score}`, 6, 6);
  }

  /**
   * Current score.
   */
  public getScore(): number {
    return this.score;
  }

  /**
   * Whether run ended.
   */
  public isOver(): boolean {
    return this.over;
  }

  private serve(dir: 1 | -1): void {
    this.ball = {
      x: 160,
      y: 120,
      vx: 150 * dir,
      vy: (Math.random() * 2 - 1) * 90,
      r: 4,
    };
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function circleHitsPaddle(ball: Ball, paddle: Paddle): boolean {
  const px = paddle.x - paddle.w / 2;
  const py = paddle.y - paddle.h / 2;
  const closestX = clamp(ball.x, px, px + paddle.w);
  const closestY = clamp(ball.y, py, py + paddle.h);
  const dx = ball.x - closestX;
  const dy = ball.y - closestY;
  return dx * dx + dy * dy <= ball.r * ball.r;
}


