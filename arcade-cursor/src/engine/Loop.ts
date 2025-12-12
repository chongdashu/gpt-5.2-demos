export type LoopCallback = (args: { dtSeconds: number; nowSeconds: number }) => void;

/**
 * Loop wraps requestAnimationFrame and provides a clamped delta time.
 */
export class Loop {
  private raf: number | null = null;
  private lastMs: number | null = null;
  private readonly cb: LoopCallback;

  /**
   * @param cb Callback invoked on each animation frame.
   */
  public constructor(cb: LoopCallback) {
    this.cb = cb;
  }

  /**
   * Starts the RAF loop (no-op if already running).
   */
  public start(): void {
    if (this.raf !== null) return;
    this.lastMs = performance.now();
    this.raf = requestAnimationFrame(this.tick);
  }

  /**
   * Stops the RAF loop.
   */
  public stop(): void {
    if (this.raf !== null) cancelAnimationFrame(this.raf);
    this.raf = null;
    this.lastMs = null;
  }

  private readonly tick = (nowMs: number): void => {
    const last = this.lastMs ?? nowMs;
    this.lastMs = nowMs;
    const dtSeconds = Math.min(0.05, Math.max(0, (nowMs - last) / 1000));
    this.cb({ dtSeconds, nowSeconds: nowMs / 1000 });
    this.raf = requestAnimationFrame(this.tick);
  };
}


