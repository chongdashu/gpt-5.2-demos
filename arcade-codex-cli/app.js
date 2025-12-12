import { SnakeGame } from "./games/snake.js";
import { PongGame } from "./games/pong.js";
import { ShooterGame } from "./games/shooter.js";
import { BreakoutGame } from "./games/breakout.js";

const canvas = document.getElementById("screen");
const ctx = canvas.getContext("2d");

const ui = {
  title: document.getElementById("game-title"),
  score: document.getElementById("score"),
  high: document.getElementById("high-score"),
  instructions: document.getElementById("instructions"),
  hint: document.getElementById("hint"),
};

const games = [
  { id: "snake", title: "Neon Snake", Game: SnakeGame },
  { id: "pong", title: "Pong Duel", Game: PongGame },
  { id: "shooter", title: "Star Blaster", Game: ShooterGame },
  { id: "breakout", title: "Breakout Remix", Game: BreakoutGame },
];

class ArcadeEngine {
  constructor(canvas, ctx, ui, games) {
    this.canvas = canvas;
    this.ctx = ctx;
    this.ui = ui;
    this.games = games;

    this.state = "menu"; // menu | playing | paused | gameover
    this.selectedIndex = 0;
    this.currentGame = null;
    this.lastTime = 0;
    this.score = 0;
    this.highScore = 0;
    this.message = "";
    this.keysDown = new Set();

    this.resize();
    window.addEventListener("resize", () => this.resize());

    window.addEventListener("keydown", (e) => this.onKeyDown(e));
    window.addEventListener("keyup", (e) => this.onKeyUp(e));

    this.setHint("Use ↑/↓ to pick a game, Enter to play.");
    this.updateMenuInfo();
    requestAnimationFrame((t) => this.loop(t));
  }

  resize() {
    const shell = this.canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;
    const width = shell.clientWidth - 28;
    const height = Math.round(width * 0.75);
    this.canvas.style.height = `${height}px`;
    this.canvas.style.width = `${width}px`;
    this.canvas.width = Math.floor(width * dpr);
    this.canvas.height = Math.floor(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.width = width;
    this.height = height;
    if (this.currentGame?.onResize) this.currentGame.onResize(width, height);
  }

  loop(timestamp) {
    const dt = Math.min(0.033, (timestamp - this.lastTime) / 1000 || 0);
    this.lastTime = timestamp;

    if (this.state === "playing") {
      this.currentGame?.update(dt, this.keysDown);
    }

    this.render();
    requestAnimationFrame((t) => this.loop(t));
  }

  render() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    if (this.state === "menu") {
      this.renderMenu(ctx);
      return;
    }

    this.currentGame?.render(ctx);

    if (this.state === "paused") {
      this.overlay(ctx, "PAUSED", "Press P to resume");
    } else if (this.state === "gameover") {
      this.overlay(ctx, "GAME OVER", this.message || "Press Enter to retry");
    }
  }

  renderMenu(ctx) {
    ctx.fillStyle = "#02030a";
    ctx.fillRect(0, 0, this.width, this.height);

    const titleY = this.height * 0.18;
    ctx.textAlign = "center";
    ctx.fillStyle = "#7af7ff";
    ctx.shadowColor = "rgba(122,247,255,0.9)";
    ctx.shadowBlur = 18;
    ctx.font = `bold ${Math.max(22, this.width * 0.045)}px monospace`;
    ctx.fillText("SELECT GAME", this.width / 2, titleY);
    ctx.shadowBlur = 0;

    const startY = titleY + this.height * 0.12;
    const lineH = Math.max(28, this.height * 0.08);
    ctx.font = `${Math.max(16, this.width * 0.03)}px monospace`;

    this.games.forEach((g, i) => {
      const y = startY + i * lineH;
      const selected = i === this.selectedIndex;
      ctx.fillStyle = selected ? "#ff6ad5" : "#e6ebff";
      if (selected) {
        ctx.fillRect(this.width * 0.22, y - lineH * 0.62, this.width * 0.56, lineH * 0.9);
        ctx.fillStyle = "#050615";
      }
      ctx.fillText(`${i + 1}. ${g.title}`, this.width / 2, y);
    });

    ctx.fillStyle = "#9aa3c9";
    ctx.font = `${Math.max(12, this.width * 0.022)}px monospace`;
    ctx.fillText("↑/↓ to choose • Enter to start • Esc to quit game", this.width / 2, this.height * 0.9);
  }

  overlay(ctx, headline, sub) {
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.textAlign = "center";
    ctx.fillStyle = "#e6ebff";
    ctx.font = `bold ${Math.max(26, this.width * 0.06)}px monospace`;
    ctx.fillText(headline, this.width / 2, this.height * 0.45);
    ctx.fillStyle = "#9aa3c9";
    ctx.font = `${Math.max(14, this.width * 0.025)}px monospace`;
    ctx.fillText(sub, this.width / 2, this.height * 0.55);
    ctx.restore();
  }

  startGame(index = this.selectedIndex) {
    const meta = this.games[index];
    this.selectedIndex = index;
    this.currentGame = new meta.Game();
    this.currentGame.init(this);
    this.state = "playing";
    this.score = 0;
    this.highScore = this.getHighScore(meta.id);
    this.ui.title.textContent = meta.title;
    this.ui.high.textContent = this.highScore;
    this.ui.score.textContent = "0";
    this.ui.instructions.textContent = this.currentGame.getInstructions?.() || "";
    this.setHint("Esc: menu • P: pause");
  }

  endGame(message = "") {
    this.state = "gameover";
    this.message = message;
    this.setHint("Enter to retry • Esc to menu");
  }

  setScore(score) {
    this.score = score;
    this.ui.score.textContent = String(score);
    const gameId = this.games[this.selectedIndex]?.id;
    const best = this.getHighScore(gameId);
    if (score > best) {
      this.setHighScore(gameId, score);
      this.ui.high.textContent = String(score);
    }
  }

  getHighScore(gameId) {
    try {
      return Number(localStorage.getItem(`arcade.high.${gameId}`)) || 0;
    } catch {
      return 0;
    }
  }

  setHighScore(gameId, score) {
    try {
      localStorage.setItem(`arcade.high.${gameId}`, String(score));
    } catch {}
  }

  setHint(text) {
    this.ui.hint.textContent = text;
  }

  updateMenuInfo() {
    const meta = this.games[this.selectedIndex];
    if (!meta) return;
    this.ui.title.textContent = meta.title;
    this.ui.score.textContent = "0";
    this.ui.high.textContent = String(this.getHighScore(meta.id));
    try {
      this.ui.instructions.textContent = new meta.Game().getInstructions?.() || "";
    } catch {
      this.ui.instructions.textContent = "";
    }
  }

  onKeyDown(e) {
    const code = e.code;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) {
      e.preventDefault();
    }
    if (this.keysDown.has(code)) return;
    this.keysDown.add(code);

    if (this.state === "menu") {
      let moved = false;
      if (code === "ArrowUp" || code === "KeyW") {
        this.selectedIndex = (this.selectedIndex - 1 + this.games.length) % this.games.length;
        moved = true;
      } else if (code === "ArrowDown" || code === "KeyS") {
        this.selectedIndex = (this.selectedIndex + 1) % this.games.length;
        moved = true;
      } else if (code === "Enter" || code === "NumpadEnter") {
        this.startGame(this.selectedIndex);
      } else if (/Digit[1-9]/.test(code)) {
        const idx = Number(code.replace("Digit", "")) - 1;
        if (idx < this.games.length) {
          this.selectedIndex = idx;
          this.startGame(idx);
        }
      }
      if (moved) this.updateMenuInfo();
      return;
    }

    if (code === "Escape") {
      this.backToMenu();
      return;
    }

    if (code === "KeyP") {
      if (this.state === "playing") this.state = "paused";
      else if (this.state === "paused") this.state = "playing";
      return;
    }

    if (this.state === "gameover" && (code === "Enter" || code === "NumpadEnter")) {
      this.startGame(this.selectedIndex);
      return;
    }

    if (this.state === "playing") {
      this.currentGame?.onKeyDown?.(code);
    }
  }

  onKeyUp(e) {
    this.keysDown.delete(e.code);
    if (this.state === "playing") {
      this.currentGame?.onKeyUp?.(e.code);
    }
  }

  backToMenu() {
    this.state = "menu";
    this.currentGame?.dispose?.();
    this.currentGame = null;
    this.updateMenuInfo();
    this.setHint("Use ↑/↓ to pick a game, Enter to play.");
  }
}

// Boot
new ArcadeEngine(canvas, ctx, ui, games);
