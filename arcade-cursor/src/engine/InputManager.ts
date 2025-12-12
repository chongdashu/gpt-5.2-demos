export type InputBindings = {
  preventDefaultCodes: Set<string>;
};

/**
 * InputManager provides keyboard state (held + edge-triggered presses).
 * Uses KeyboardEvent.code (e.g. ArrowUp, KeyW, Space).
 */
export class InputManager {
  private readonly down = new Set<string>();
  private readonly pressed = new Set<string>();
  private readonly released = new Set<string>();
  private enabled = true;
  private attached = false;

  private bindings: InputBindings = {
    preventDefaultCodes: new Set<string>([
      "ArrowUp",
      "ArrowDown",
      "ArrowLeft",
      "ArrowRight",
      "Space",
      "PageUp",
      "PageDown",
      "Home",
      "End",
    ]),
  };

  /**
   * Attaches global keyboard listeners. Safe to call once.
   */
  public attach(): void {
    if (this.attached) return;
    this.attached = true;
    window.addEventListener("keydown", this.onKeyDown, { passive: false });
    window.addEventListener("keyup", this.onKeyUp, { passive: false });
    window.addEventListener("blur", this.onBlur, { passive: true });
  }

  /**
   * Enables/disables capturing. When disabled, all state is cleared.
   */
  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) this.resetAll();
  }

  /**
   * Clears edge-triggered sets for the next frame.
   */
  public endFrame(): void {
    this.pressed.clear();
    this.released.clear();
  }

  /**
   * Whether a key is currently held down.
   */
  public isDown(code: string): boolean {
    return this.down.has(code);
  }

  /**
   * Whether a key was pressed since the last endFrame().
   */
  public wasPressed(code: string): boolean {
    return this.pressed.has(code);
  }

  /**
   * Whether a key was released since the last endFrame().
   */
  public wasReleased(code: string): boolean {
    return this.released.has(code);
  }

  /**
   * Returns true if pressed, and consumes the pressed event for this frame.
   */
  public consumePressed(code: string): boolean {
    if (!this.pressed.has(code)) return false;
    this.pressed.delete(code);
    return true;
  }

  /**
   * Updates which keys should call preventDefault().
   */
  public setBindings(bindings: Partial<InputBindings>): void {
    this.bindings = { ...this.bindings, ...bindings };
  }

  private resetAll(): void {
    this.down.clear();
    this.pressed.clear();
    this.released.clear();
  }

  private readonly onBlur = (): void => {
    this.resetAll();
  };

  private readonly onKeyDown = (ev: KeyboardEvent): void => {
    if (!this.enabled) return;
    if (this.bindings.preventDefaultCodes.has(ev.code)) ev.preventDefault();

    const alreadyDown = this.down.has(ev.code);
    this.down.add(ev.code);
    if (!alreadyDown) this.pressed.add(ev.code);
  };

  private readonly onKeyUp = (ev: KeyboardEvent): void => {
    if (!this.enabled) return;
    if (this.bindings.preventDefaultCodes.has(ev.code)) ev.preventDefault();

    this.down.delete(ev.code);
    this.released.add(ev.code);
  };
}


