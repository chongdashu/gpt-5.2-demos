/**
 * AudioManager provides tiny arcade-style blips using WebAudio.
 * Audio is optional and can be muted; it initializes lazily on first use.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private muted = false;

  /**
   * Sets muted flag (audio will not play when muted).
   */
  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  /**
   * Returns muted flag.
   */
  public isMuted(): boolean {
    return this.muted;
  }

  /**
   * Plays a short beep. Safe to call frequently; each call creates a tiny osc node.
   */
  public beep(args: { freqHz: number; durationMs: number; gain?: number; type?: OscillatorType }): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = args.type ?? "square";
    osc.frequency.setValueAtTime(args.freqHz, now);

    const g = Math.max(0, Math.min(1, args.gain ?? 0.06));
    gainNode.gain.setValueAtTime(0, now);
    gainNode.gain.linearRampToValueAtTime(g, now + 0.002);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, now + args.durationMs / 1000);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + args.durationMs / 1000 + 0.01);
  }

  private ensureContext(): AudioContext | null {
    try {
      if (!this.ctx) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const Ctor = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext | undefined;
        if (!Ctor) return null;
        this.ctx = new Ctor();
      }
      // Resume if suspended (requires user gesture; if not available, it will throw or remain suspended)
      if (this.ctx.state === "suspended") {
        void this.ctx.resume().catch(() => undefined);
      }
      return this.ctx;
    } catch {
      return null;
    }
  }
}


