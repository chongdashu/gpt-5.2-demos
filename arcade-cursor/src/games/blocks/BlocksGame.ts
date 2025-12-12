import type { GameContext, GameRenderArgs, IGame } from "../../engine/types";

type Cell = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
type PieceType = 1 | 2 | 3 | 4 | 5 | 6 | 7;
type ActivePiece = { type: PieceType; rot: number; x: number; y: number };

/**
 * Falling Blocks (Tetris-like): rotate, stack, clear lines.
 * This is a simplified implementation (no advanced wall-kick tables) but feels good to play.
 */
export class BlocksGame implements IGame {
  public readonly id = "blocks" as const;
  public readonly name = "Falling Blocks";

  private readonly gridW = 10;
  private readonly gridH = 20;
  private readonly cell = 12;

  private board: Cell[][] = [];
  private active: ActivePiece | null = null;
  private next: PieceType = 1;
  private dropAcc = 0;

  private score = 0;
  private lines = 0;
  private level = 0;
  private over = false;

  /**
   * Per-game controls.
   */
  public getControls(): string[] {
    return ["Move: ←/→", "Rotate: ↑", "Soft drop: ↓", "Hard drop: Space"];
  }

  /**
   * Resets to a fresh run.
   */
  public reset(): void {
    this.board = Array.from({ length: this.gridH }, () => Array.from({ length: this.gridW }, () => 0 as Cell));
    this.score = 0;
    this.lines = 0;
    this.level = 0;
    this.over = false;
    this.dropAcc = 0;
    this.next = this.randomPiece();
    this.spawn();
  }

  /**
   * Advances simulation.
   */
  public update(dtSeconds: number, ctx: GameContext): void {
    if (this.over) return;
    if (!this.active) this.spawn();
    if (!this.active) return;

    // Input: move
    if (ctx.input.consumePressed("ArrowLeft") || ctx.input.consumePressed("KeyA")) this.tryMove(-1, 0);
    if (ctx.input.consumePressed("ArrowRight") || ctx.input.consumePressed("KeyD")) this.tryMove(1, 0);
    if (ctx.input.consumePressed("ArrowUp") || ctx.input.consumePressed("KeyW")) this.tryRotate(1);

    // Soft drop while held
    const soft = ctx.input.isDown("ArrowDown") || ctx.input.isDown("KeyS");
    const gravity = this.dropSecondsPerCell();
    const step = soft ? gravity * 0.10 : gravity;
    this.dropAcc += dtSeconds;

    // Hard drop
    if (ctx.input.consumePressed("Space")) {
      let moved = 0;
      while (this.tryMove(0, 1)) moved += 1;
      if (moved > 0) this.score += moved * 2;
      ctx.audio.beep({ freqHz: 820, durationMs: 35, gain: 0.04, type: "square" });
      this.lockAndClear(ctx);
      return;
    }

    while (this.dropAcc >= step) {
      this.dropAcc -= step;
      if (!this.tryMove(0, 1)) {
        this.lockAndClear(ctx);
        break;
      } else if (soft) {
        this.score += 1;
      }
    }
  }

  /**
   * Renders the board + active piece.
   */
  public render(args: GameRenderArgs): void {
    const { ctx } = args;
    ctx.fillStyle = "#020308";
    ctx.fillRect(0, 0, 320, 240);

    // Playfield placement (centered)
    const fieldW = this.gridW * this.cell;
    const fieldH = this.gridH * this.cell;
    const ox = Math.floor((320 - fieldW) / 2);
    const oy = 0;

    // Field background
    ctx.fillStyle = "rgba(255,255,255,0.03)";
    ctx.fillRect(ox - 6, oy + 6, fieldW + 12, fieldH - 12);
    ctx.strokeStyle = "rgba(108,246,255,0.16)";
    ctx.lineWidth = 2;
    ctx.strokeRect(ox - 6.5, oy + 6.5, fieldW + 13, fieldH - 13);

    // Cells
    for (let y = 0; y < this.gridH; y += 1) {
      for (let x = 0; x < this.gridW; x += 1) {
        const v = this.board[y]![x]!;
        if (v === 0) continue;
        ctx.fillStyle = colorFor(v as PieceType);
        ctx.fillRect(ox + x * this.cell + 1, oy + y * this.cell + 7, this.cell - 2, this.cell - 2);
      }
    }

    // Active piece
    if (this.active) {
      const cells = pieceCells(this.active.type, this.active.rot);
      // Ghost
      let ghostY = this.active.y;
      while (this.canPlace({ ...this.active, y: ghostY + 1 })) ghostY += 1;
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = colorFor(this.active.type);
      for (const c of cells) {
        ctx.fillRect(ox + (this.active.x + c.x) * this.cell + 1, oy + (ghostY + c.y) * this.cell + 7, this.cell - 2, this.cell - 2);
      }
      ctx.globalAlpha = 1;

      // Solid piece
      ctx.fillStyle = colorFor(this.active.type);
      for (const c of cells) {
        ctx.fillRect(ox + (this.active.x + c.x) * this.cell + 1, oy + (this.active.y + c.y) * this.cell + 7, this.cell - 2, this.cell - 2);
      }
    }

    // HUD
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.font = "700 12px ui-monospace, Menlo, Monaco, Consolas, monospace";
    ctx.fillStyle = "rgba(231,235,255,0.92)";
    ctx.fillText(`SCORE ${this.score}`, 6, 6);
    ctx.fillStyle = "rgba(182,189,223,0.9)";
    ctx.fillText(`LINES ${this.lines}`, 6, 22);
    ctx.fillText(`LEVEL ${this.level}`, 6, 38);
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

  private dropSecondsPerCell(): number {
    // Roughly classic-ish pacing; level increases every 10 lines.
    return Math.max(0.08, 0.78 - this.level * 0.06);
  }

  private spawn(): void {
    const type = this.next;
    this.next = this.randomPiece();
    const piece: ActivePiece = { type, rot: 0, x: 3, y: 0 };
    // Nudge spawn for I piece
    if (type === 1) piece.x = 3;
    this.active = piece;
    if (!this.canPlace(piece)) {
      this.over = true;
      this.active = null;
    }
  }

  private lockAndClear(ctx: GameContext): void {
    if (!this.active) return;
    const cells = pieceCells(this.active.type, this.active.rot);
    for (const c of cells) {
      const x = this.active.x + c.x;
      const y = this.active.y + c.y;
      if (y < 0 || y >= this.gridH || x < 0 || x >= this.gridW) continue;
      this.board[y]![x] = this.active.type;
    }
    this.active = null;

    // Clear lines
    let cleared = 0;
    for (let y = this.gridH - 1; y >= 0; y -= 1) {
      if (this.board[y]!.every((v) => v !== 0)) {
        this.board.splice(y, 1);
        this.board.unshift(Array.from({ length: this.gridW }, () => 0 as Cell));
        cleared += 1;
        y += 1;
      }
    }

    if (cleared > 0) {
      this.lines += cleared;
      const base = [0, 100, 300, 500, 800][cleared] ?? 0;
      this.score += base * (this.level + 1);
      ctx.audio.beep({ freqHz: 1040, durationMs: 45, gain: 0.05, type: "square" });
      this.level = Math.floor(this.lines / 10);
    } else {
      ctx.audio.beep({ freqHz: 460, durationMs: 18, gain: 0.03, type: "square" });
    }

    this.spawn();
  }

  private tryMove(dx: number, dy: number): boolean {
    if (!this.active) return false;
    const next = { ...this.active, x: this.active.x + dx, y: this.active.y + dy };
    if (!this.canPlace(next)) return false;
    this.active = next;
    return true;
  }

  private tryRotate(dir: 1 | -1): boolean {
    if (!this.active) return false;
    const rot = (this.active.rot + (dir === 1 ? 1 : 3)) % 4;
    const tries = [
      { x: 0, y: 0 },
      { x: -1, y: 0 },
      { x: 1, y: 0 },
      { x: -2, y: 0 },
      { x: 2, y: 0 },
      { x: 0, y: -1 },
    ];
    for (const t of tries) {
      const next = { ...this.active, rot, x: this.active.x + t.x, y: this.active.y + t.y };
      if (this.canPlace(next)) {
        this.active = next;
        return true;
      }
    }
    return false;
  }

  private canPlace(p: ActivePiece): boolean {
    const cells = pieceCells(p.type, p.rot);
    for (const c of cells) {
      const x = p.x + c.x;
      const y = p.y + c.y;
      if (x < 0 || x >= this.gridW) return false;
      if (y >= this.gridH) return false;
      if (y >= 0 && this.board[y]![x]! !== 0) return false;
    }
    return true;
  }

  private randomPiece(): PieceType {
    // Basic 7-bag-ish feel without full bag: pick uniform.
    const n = 1 + Math.floor(Math.random() * 7);
    return n as PieceType;
  }
}

type CellOffset = { x: number; y: number };

function pieceCells(type: PieceType, rot: number): CellOffset[] {
  // Coordinates in 4x4-ish local space.
  const r = ((rot % 4) + 4) % 4;
  const base: Record<PieceType, CellOffset[]> = {
    1: [
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 3, y: 1 },
    ], // I
    2: [
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ], // O
    3: [
      { x: 1, y: 1 },
      { x: 0, y: 2 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ], // T
    4: [
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 0, y: 2 },
      { x: 1, y: 2 },
    ], // S
    5: [
      { x: 0, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ], // Z
    6: [
      { x: 0, y: 1 },
      { x: 0, y: 2 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ], // J
    7: [
      { x: 2, y: 1 },
      { x: 0, y: 2 },
      { x: 1, y: 2 },
      { x: 2, y: 2 },
    ], // L
  };
  const cells = base[type];
  if (type === 2) return cells; // O doesn't rotate
  if (r === 0) return cells;
  // Rotate around center (1.5,1.5) in a 4x4 grid
  return cells.map((c) => rotate(c, r));
}

function rotate(c: CellOffset, times: number): CellOffset {
  let x = c.x;
  let y = c.y;
  for (let i = 0; i < times; i += 1) {
    const nx = 3 - y;
    const ny = x;
    x = nx;
    y = ny;
  }
  return { x, y };
}

function colorFor(v: PieceType): string {
  switch (v) {
    case 1:
      return "rgba(108,246,255,0.9)";
    case 2:
      return "rgba(255,204,102,0.9)";
    case 3:
      return "rgba(255,59,212,0.85)";
    case 4:
      return "rgba(146,255,108,0.85)";
    case 5:
      return "rgba(231,235,255,0.85)";
    case 6:
      return "rgba(170,140,255,0.85)";
    case 7:
      return "rgba(255,120,90,0.85)";
  }
}


