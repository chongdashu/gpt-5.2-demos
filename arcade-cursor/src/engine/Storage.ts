import type { GameId } from "./types";

type PersistedStateV1 = {
  version: 1;
  muted: boolean;
  highscores: Record<GameId, number>;
};

const DEFAULT_STATE: PersistedStateV1 = {
  version: 1,
  muted: false,
  highscores: {
    snake: 0,
    breakout: 0,
    shooter: 0,
    blocks: 0,
    pong: 0,
  },
};

/**
 * Storage persists highscores and settings in localStorage.
 */
export class Storage {
  private readonly key: string;

  /**
   * @param key localStorage key namespace.
   */
  public constructor(key: string) {
    this.key = key;
  }

  /**
   * Returns the stored high score for a game.
   */
  public getHighScore(gameId: GameId): number {
    return this.read().highscores[gameId] ?? 0;
  }

  /**
   * Updates high score only if the new score is higher.
   */
  public setHighScoreIfBest(gameId: GameId, score: number): boolean {
    const state = this.read();
    const current = state.highscores[gameId] ?? 0;
    if (score <= current) return false;
    state.highscores[gameId] = score;
    this.write(state);
    return true;
  }

  /**
   * Returns whether audio is muted.
   */
  public getMuted(): boolean {
    return this.read().muted;
  }

  /**
   * Sets muted flag.
   */
  public setMuted(muted: boolean): void {
    const state = this.read();
    state.muted = muted;
    this.write(state);
  }

  private read(): PersistedStateV1 {
    try {
      const raw = localStorage.getItem(this.key);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw) as Partial<PersistedStateV1> | null;
      if (!parsed || parsed.version !== 1) return structuredClone(DEFAULT_STATE);
      return {
        version: 1,
        muted: typeof parsed.muted === "boolean" ? parsed.muted : DEFAULT_STATE.muted,
        highscores: { ...DEFAULT_STATE.highscores, ...(parsed.highscores ?? {}) },
      };
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  private write(state: PersistedStateV1): void {
    try {
      localStorage.setItem(this.key, JSON.stringify(state));
    } catch {
      // ignore (private mode, quota, etc.)
    }
  }
}


