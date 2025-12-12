import { BaseGame } from "./base.js";
import { randInt, drawPixelText } from "./utils.js";

export class SnakeGame extends BaseGame {
  init(engine) {
    super.init(engine);
    this.gridSize = 20;
    this.reset();
  }

  reset() {
    this.cols = Math.floor(this.width / this.gridSize);
    this.rows = Math.floor(this.height / this.gridSize);
    const startX = Math.floor(this.cols / 2);
    const startY = Math.floor(this.rows / 2);
    this.snake = [{ x: startX, y: startY }];
    this.dir = { x: 1, y: 0 };
    this.nextDir = { x: 1, y: 0 };
    this.speed = 9; // tiles per second
    this.acc = 0;
    this.score = 0;
    this.spawnFood();
    this.engine.setScore(0);
  }

  spawnFood() {
    while (true) {
      const food = { x: randInt(0, this.cols - 1), y: randInt(0, this.rows - 1) };
      if (!this.snake.some((s) => s.x === food.x && s.y === food.y)) {
        this.food = food;
        return;
      }
    }
  }

  onKeyDown(code) {
    const map = {
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      KeyW: { x: 0, y: -1 },
      KeyS: { x: 0, y: 1 },
      KeyA: { x: -1, y: 0 },
      KeyD: { x: 1, y: 0 },
    };
    const nd = map[code];
    if (!nd) return;
    if (nd.x === -this.dir.x && nd.y === -this.dir.y) return;
    this.nextDir = nd;
  }

  update(dt) {
    this.acc += dt;
    const step = 1 / this.speed;
    while (this.acc >= step) {
      this.acc -= step;
      this.dir = this.nextDir;
      const head = this.snake[0];
      const next = { x: head.x + this.dir.x, y: head.y + this.dir.y };

      if (next.x < 0 || next.y < 0 || next.x >= this.cols || next.y >= this.rows) {
        this.engine.endGame("Hit the wall");
        return;
      }
      if (this.snake.some((s) => s.x === next.x && s.y === next.y)) {
        this.engine.endGame("Bit your tail");
        return;
      }

      this.snake.unshift(next);
      if (next.x === this.food.x && next.y === this.food.y) {
        this.score += 10;
        this.engine.setScore(this.score);
        this.speed = Math.min(16, this.speed + 0.25);
        this.spawnFood();
      } else {
        this.snake.pop();
      }
    }
  }

  render(ctx) {
    ctx.fillStyle = "#02030a";
    ctx.fillRect(0, 0, this.width, this.height);

    // grid glow
    ctx.strokeStyle = "rgba(255,255,255,0.04)";
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.cols; x++) {
      ctx.beginPath();
      ctx.moveTo(x * this.gridSize, 0);
      ctx.lineTo(x * this.gridSize, this.rows * this.gridSize);
      ctx.stroke();
    }
    for (let y = 0; y <= this.rows; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * this.gridSize);
      ctx.lineTo(this.cols * this.gridSize, y * this.gridSize);
      ctx.stroke();
    }

    // food
    ctx.save();
    ctx.shadowColor = "rgba(255,106,213,0.9)";
    ctx.shadowBlur = 18;
    ctx.fillStyle = "#ff6ad5";
    ctx.fillRect(this.food.x * this.gridSize + 2, this.food.y * this.gridSize + 2, this.gridSize - 4, this.gridSize - 4);
    ctx.restore();

    // snake
    ctx.save();
    ctx.shadowColor = "rgba(155,255,122,0.9)";
    ctx.shadowBlur = 12;
    this.snake.forEach((s, i) => {
      ctx.fillStyle = i === 0 ? "#9bff7a" : "#57d96a";
      ctx.fillRect(s.x * this.gridSize + 1, s.y * this.gridSize + 1, this.gridSize - 2, this.gridSize - 2);
    });
    ctx.restore();

    drawPixelText(ctx, `Score ${this.score}`, 10, 22, 16, "#9aa3c9", "left");
  }

  onResize(width, height) {
    super.onResize(width, height);
    this.reset();
  }

  getInstructions() {
    return "Eat the neon fruit, grow longer, and avoid walls or your own tail.";
  }
}

