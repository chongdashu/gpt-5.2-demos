import type { GameContext, GameRenderArgs, IGame } from "../../engine/types";

type Bullet = { x: number; y: number; vy: number; from: "player" | "enemy" };
type Enemy = { x: number; y: number; alive: boolean };

/**
 * Space Shooter: move, shoot, clear waves. Inspired by classic invaders.
 */
export class ShooterGame implements IGame {
  public readonly id = "shooter" as const;
  public readonly name = "Space Shooter";

  private playerX = 160;
  private playerY = 212;
  private readonly playerW = 16;
  private readonly playerH = 10;

  private bullets: Bullet[] = [];
  private enemies: Enemy[] = [];
  private enemyDir: 1 | -1 = 1;
  private enemySpeed = 26;
  private enemyStepDown = 10;
  private enemyShootAcc = 0;
  private shotCooldown = 0;

  private score = 0;
  private over = false;
  private won = false;

  /**
   * Per-game control hints.
   */
  public getControls(): string[] {
    return ["Move: Arrows / WASD", "Shoot: Space"];
  }

  /**
   * Resets state for a new run.
   */
  public reset(): void {
    this.playerX = 160;
    this.playerY = 212;
    this.bullets = [];
    this.score = 0;
    this.over = false;
    this.won = false;
    this.enemyDir = 1;
    this.enemySpeed = 26;
    this.enemyShootAcc = 0;
    this.shotCooldown = 0;
    this.buildEnemies();
  }

  /**
   * Advances simulation.
   */
  public update(dtSeconds: number, ctx: GameContext): void {
    if (this.over) return;

    // Player move
    const left = ctx.input.isDown("ArrowLeft") || ctx.input.isDown("KeyA");
    const right = ctx.input.isDown("ArrowRight") || ctx.input.isDown("KeyD");
    const up = ctx.input.isDown("ArrowUp") || ctx.input.isDown("KeyW");
    const down = ctx.input.isDown("ArrowDown") || ctx.input.isDown("KeyS");
    const speed = 150;
    if (left) this.playerX -= speed * dtSeconds;
    if (right) this.playerX += speed * dtSeconds;
    if (up) this.playerY -= speed * dtSeconds * 0.6;
    if (down) this.playerY += speed * dtSeconds * 0.6;
    this.playerX = clamp(this.playerX, 12, 320 - 12);
    this.playerY = clamp(this.playerY, 150, 228);

    // Shooting
    this.shotCooldown = Math.max(0, this.shotCooldown - dtSeconds);
    if (ctx.input.isDown("Space") && this.shotCooldown <= 0) {
      this.shotCooldown = 0.18;
      this.bullets.push({ x: this.playerX, y: this.playerY - 8, vy: -240, from: "player" });
      ctx.audio.beep({ freqHz: 980, durationMs: 28, gain: 0.04, type: "square" });
    }

    // Enemies movement
    const aliveEnemies = this.enemies.filter((e) => e.alive);
    if (aliveEnemies.length === 0) {
      this.over = true;
      this.won = true;
      ctx.audio.beep({ freqHz: 1200, durationMs: 160, gain: 0.05, type: "square" });
      return;
    }

    const minX = Math.min(...aliveEnemies.map((e) => e.x));
    const maxX = Math.max(...aliveEnemies.map((e) => e.x));
    const hitEdge = (this.enemyDir === 1 && maxX > 308) || (this.enemyDir === -1 && minX < 12);
    if (hitEdge) {
      this.enemyDir = this.enemyDir === 1 ? -1 : 1;
      for (const e of aliveEnemies) e.y += this.enemyStepDown;
      ctx.audio.beep({ freqHz: 420, durationMs: 22, gain: 0.03, type: "square" });
      // Speed up slightly as they descend
      this.enemySpeed = Math.min(70, this.enemySpeed + 3);
    } else {
      for (const e of aliveEnemies) e.x += this.enemyDir * this.enemySpeed * dtSeconds;
    }

    // Enemy shooting
    this.enemyShootAcc += dtSeconds;
    const shootEvery = 0.75;
    if (this.enemyShootAcc >= shootEvery) {
      this.enemyShootAcc -= shootEvery;
      const shooters = aliveEnemies.filter((_e, idx) => idx % 2 === 0);
      const pick = shooters.length > 0 ? shooters[Math.floor(Math.random() * shooters.length)] : aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];
      if (pick) this.bullets.push({ x: pick.x, y: pick.y + 10, vy: 140, from: "enemy" });
    }

    // Bullets
    for (const b of this.bullets) b.y += b.vy * dtSeconds;
    this.bullets = this.bullets.filter((b) => b.y > -20 && b.y < 260);

    // Collisions: player bullets vs enemies
    for (const b of this.bullets) {
      if (b.from !== "player") continue;
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (pointInRect(b.x, b.y, e.x - 8, e.y - 6, 16, 12)) {
          e.alive = false;
          b.y = -999;
          this.score += 100;
          ctx.audio.beep({ freqHz: 760, durationMs: 35, gain: 0.05, type: "square" });
          break;
        }
      }
    }

    // Collisions: enemy bullets vs player
    for (const b of this.bullets) {
      if (b.from !== "enemy") continue;
      if (pointInRect(b.x, b.y, this.playerX - this.playerW / 2, this.playerY - this.playerH / 2, this.playerW, this.playerH)) {
        this.over = true;
        this.won = false;
        ctx.audio.beep({ freqHz: 170, durationMs: 140, gain: 0.06, type: "sawtooth" });
        break;
      }
    }

    // Invaders reach bottom
    if (aliveEnemies.some((e) => e.y > 208)) {
      this.over = true;
      this.won = false;
      ctx.audio.beep({ freqHz: 150, durationMs: 160, gain: 0.06, type: "sawtooth" });
    }
  }

  /**
   * Draws the current frame.
   */
  public render(args: GameRenderArgs): void {
    const { ctx } = args;
    ctx.fillStyle = "#020308";
    ctx.fillRect(0, 0, 320, 240);

    // Background stars
    ctx.fillStyle = "rgba(108,246,255,0.8)";
    for (let i = 0; i < 60; i += 1) {
      const x = (Math.sin(i * 91.7) * 0.5 + 0.5) * 320;
      const y = ((args.viewport.logicalHeight + i * 37 + performance.now() * 0.02) % 240);
      ctx.fillRect(x, y, 1, 1);
    }

    // Enemies
    for (const e of this.enemies) {
      if (!e.alive) continue;
      ctx.fillStyle = "rgba(255,59,212,0.85)";
      ctx.fillRect(e.x - 7, e.y - 5, 14, 10);
      ctx.fillStyle = "rgba(231,235,255,0.8)";
      ctx.fillRect(e.x - 4, e.y - 1, 8, 2);
    }

    // Player ship
    ctx.fillStyle = "rgba(146,255,108,0.9)";
    ctx.fillRect(this.playerX - this.playerW / 2, this.playerY - this.playerH / 2, this.playerW, this.playerH);
    ctx.fillStyle = "rgba(231,235,255,0.8)";
    ctx.fillRect(this.playerX - 2, this.playerY - 7, 4, 4);

    // Bullets
    for (const b of this.bullets) {
      ctx.fillStyle = b.from === "player" ? "rgba(231,235,255,0.95)" : "rgba(255,204,102,0.9)";
      ctx.fillRect(b.x - 1, b.y - 3, 2, 6);
    }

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
   * Whether the run has ended.
   */
  public isOver(): boolean {
    return this.over;
  }

  /**
   * Title shown by the unified game-over overlay.
   */
  public getGameOverTitle(): string {
    return this.won ? "YOU WIN" : "GAME OVER";
  }

  private buildEnemies(): void {
    const cols = 8;
    const rows = 4;
    const startX = 70;
    const startY = 52;
    const gapX = 22;
    const gapY = 18;
    const enemies: Enemy[] = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        enemies.push({ x: startX + c * gapX, y: startY + r * gapY, alive: true });
      }
    }
    this.enemies = enemies;
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function pointInRect(px: number, py: number, x: number, y: number, w: number, h: number): boolean {
  return px >= x && px <= x + w && py >= y && py <= y + h;
}


