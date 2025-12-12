import { GameManager } from "./GameManager";

type AppShellElements = {
  cabinet: HTMLDivElement;
  canvas: HTMLCanvasElement;
  creditsValue: HTMLDivElement;
  gameValue: HTMLDivElement;
  scoreValue: HTMLDivElement;
  highScoreValue: HTMLDivElement;
  list: HTMLDivElement;
  controls: HTMLDivElement;
};

/**
 * AppShell renders the arcade cabinet UI and hosts the canvas + side panel.
 * It delegates all game logic to the GameManager.
 */
export class AppShell {
  private readonly root: HTMLElement;
  private readonly el: AppShellElements;
  private readonly manager: GameManager;

  /**
   * @param root The element to mount the arcade cabinet UI into.
   */
  public constructor(root: HTMLElement) {
    this.root = root;
    this.el = this.render();
    this.manager = new GameManager({
      canvas: this.el.canvas,
      hud: {
        credits: this.el.creditsValue,
        game: this.el.gameValue,
        score: this.el.scoreValue,
        highScore: this.el.highScoreValue,
      },
      gameList: this.el.list,
      controls: this.el.controls,
    });
  }

  /**
   * Mounts the UI into the DOM and starts the game manager.
   */
  public mount(): void {
    this.root.replaceChildren(this.el.cabinet);
    this.manager.start();
  }

  private render(): AppShellElements {
    const cabinet = document.createElement("div");
    cabinet.className = "cabinet";

    const marquee = document.createElement("div");
    marquee.className = "marquee";
    const marqueeTitle = document.createElement("div");
    marqueeTitle.className = "marqueeTitle";
    marqueeTitle.textContent = "ARCADE CABINET SIMULATOR";
    const marqueeSub = document.createElement("div");
    marqueeSub.className = "marqueeSub";
    marqueeSub.innerHTML =
      `Keyboard-only · <span class="kbd">Enter</span> Start · <span class="kbd">Esc</span> Menu · <span class="kbd">P</span> Pause · <span class="kbd">R</span> Restart`;
    marquee.append(marqueeTitle, marqueeSub);

    const body = document.createElement("div");
    body.className = "body";

    const screenFrame = document.createElement("div");
    screenFrame.className = "screenFrame";
    const bezel = document.createElement("div");
    bezel.className = "bezel";
    const crt = document.createElement("div");
    crt.className = "crt";

    const canvas = document.createElement("canvas");
    canvas.className = "crtCanvas";
    canvas.width = 640;
    canvas.height = 480;
    canvas.setAttribute("aria-label", "Arcade screen");
    canvas.setAttribute("role", "img");

    crt.append(canvas);
    bezel.append(crt);
    screenFrame.append(bezel);

    const panel = document.createElement("div");
    panel.className = "panel";

    const hHud = document.createElement("h2");
    hHud.textContent = "Status";

    const hudRow = document.createElement("div");
    hudRow.className = "hudRow";

    const credits = this.hudCard("Credits", "00");
    const game = this.hudCard("Game", "Menu");
    const score = this.hudCard("Score", "0");
    const high = this.hudCard("High", "0");
    hudRow.append(credits.card, game.card, score.card, high.card);

    const hGames = document.createElement("h2");
    hGames.textContent = "Games";

    const list = document.createElement("div");
    list.className = "list";

    const hControls = document.createElement("h2");
    hControls.textContent = "Controls";
    const controls = document.createElement("div");
    controls.className = "list";

    const globalControls = document.createElement("div");
    globalControls.className = "listItem";
    globalControls.innerHTML = `
      <div class="listItemTitle">Global</div>
      <div class="listItemMeta">
        <span class="kbd">↑</span>/<span class="kbd">↓</span> Select ·
        <span class="kbd">Enter</span> Start ·
        <span class="kbd">Esc</span> Menu ·
        <span class="kbd">P</span> Pause ·
        <span class="kbd">R</span> Restart ·
        <span class="kbd">M</span> Mute ·
        <span class="kbd">1</span>-<span class="kbd">5</span> Quick pick
      </div>
    `;

    const gameControls = document.createElement("div");
    gameControls.className = "listItem";
    gameControls.innerHTML = `
      <div class="listItemTitle">Selected Game</div>
      <div class="listItemMeta">Select a game to see its controls.</div>
    `;

    controls.append(globalControls, gameControls);

    panel.append(hHud, hudRow, hGames, list, hControls, controls);
    body.append(screenFrame, panel);

    const footer = document.createElement("div");
    footer.className = "footer";
    footer.innerHTML = `
      <div><strong>Tip</strong>: click anywhere once, then the keyboard is captured.</div>
      <div>Built with <strong>canvas</strong> · no framework</div>
    `;

    cabinet.append(marquee, body, footer);

    return {
      cabinet,
      canvas,
      creditsValue: credits.value,
      gameValue: game.value,
      scoreValue: score.value,
      highScoreValue: high.value,
      list,
      controls: gameControls,
    };
  }

  /**
   * Creates a small HUD card element with a label and mutable value node.
   */
  private hudCard(label: string, valueText: string): { card: HTMLDivElement; value: HTMLDivElement } {
    const card = document.createElement("div");
    card.className = "hudCard";
    const l = document.createElement("div");
    l.className = "hudLabel";
    l.textContent = label;
    const v = document.createElement("div");
    v.className = "hudValue";
    v.textContent = valueText;
    card.append(l, v);
    return { card, value: v };
  }
}


