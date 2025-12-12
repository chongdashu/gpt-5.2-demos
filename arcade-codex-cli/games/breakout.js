import { BaseGame } from "./base.js";
import { clamp, drawPixelText } from "./utils.js";

export class BreakoutGame extends BaseGame {
  init(engine) {
    super.init(engine);
    this.reset();
  }

  reset() {
    this.paddle = {
      w: Math.max(80, this.width * 0.16),
      h: 14,
      x: this.width / 2,
      y: this.height - 38,
      speed: 520,
    };
    this.ball = {
      x: this.width / 2,
      y: this.height - 60,
      r: 7,
      vx: 220,
      vy: -260,
      stuck: true,
    };
    this.lives = 3;
    this.score = 0;
    this.engine.setScore(0);
    this.makeBricks();
  }

  makeBricks() {
    const rows = 6;
    const cols = 10;
    const gap = 6;
    const top = 70;
    const left = 40;
    const brickW = (this.width - left * 2 - gap * (cols - 1)) / cols;
    const brickH = 20;
    const colors = ["#7af7ff", "#9bff7a", "#ffd166", "#ff6ad5"];
    this.bricks = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        this.bricks.push({
          x: left + c * (brickW + gap),
          y: top + r * (brickH + gap),
          w: brickW,
          h: brickH,
          alive: true,
          color: colors[r % colors.length],
        });
      }
    }
  }

  onKeyDown(code) {
    if (code === "Space" && this.ball.stuck) {
      this.ball.stuck = false;
    }
  }

  update(dt, keysDown) {
    const left = keysDown.has("ArrowLeft") || keysDown.has("KeyA");
    const right = keysDown.has("ArrowRight") || keysDown.has("KeyD");
    if (left) this.paddle.x -= this.paddle.speed * dt;
    if (right) this.paddle.x += this.paddle.speed * dt;
    this.paddle.x = clamp(this.paddle.x, this.paddle.w / 2 + 8, this.width - this.paddle.w / 2 - 8);

    if (this.ball.stuck) {
      this.ball.x = this.paddle.x;
      return;
    }

    this.ball.x += this.ball.vx * dt;
    this.ball.y += this.ball.vy * dt;

    if (this.ball.x < this.ball.r || this.ball.x > this.width - this.ball.r) {
      this.ball.vx *= -1;
      this.ball.x = clamp(this.ball.x, this.ball.r, this.width - this.ball.r);
    }
    if (this.ball.y < this.ball.r) {
      this.ball.vy *= -1;
      this.ball.y = this.ball.r;
    }

    // Paddle bounce
    const paddleTop = this.paddle.y - this.paddle.h / 2;
    if (
      this.ball.vy > 0 &&
      this.ball.y + this.ball.r >= paddleTop &&
      this.ball.x >= this.paddle.x - this.paddle.w / 2 &&
      this.ball.x <= this.paddle.x + this.paddle.w / 2 &&
      this.ball.y < this.paddle.y + this.paddle.h
    ) {
      const t = (this.ball.x - this.paddle.x) / (this.paddle.w / 2);
      this.ball.vx = t * 320;
      this.ball.vy *= -1;
      this.ball.y = paddleTop - this.ball.r;
    }

    // Brick collisions
    for (const b of this.bricks) {
      if (!b.alive) continue;
      if (
        this.ball.x + this.ball.r > b.x &&
        this.ball.x - this.ball.r < b.x + b.w &&
        this.ball.y + this.ball.r > b.y &&
        this.ball.y - this.ball.r < b.y + b.h
      ) {
        b.alive = false;
        this.score += 3;
        this.engine.setScore(this.score);

        const cx = this.ball.x - (b.x + b.w / 2);
        const cy = this.ball.y - (b.y + b.h / 2);
        if (Math.abs(cx / b.w) > Math.abs(cy / b.h)) {
          this.ball.vx *= -1;
        } else {
          this.ball.vy *= -1;
        }
        break;
      }
    }

    if (this.bricks.every((b) => !b.alive)) {
      this.engine.endGame("You cleared the wall!");
      return;
    }

    if (this.ball.y > this.height + 20) {
      this.lives--;
      if (this.lives <= 0) {
        this.engine.endGame("Out of lives");
        return;
      }
      this.ball.stuck = true;
      this.ball.x = this.paddle.x;
      this.ball.y = this.paddle.y - 22;
      this.ball.vx = 220 * (Math.random() < 0.5 ? 1 : -1);
      this.ball.vy = -260;
    }
  }

  render(ctx) {
    ctx.fillStyle = "#02030a";
    ctx.fillRect(0, 0, this.width, this.height);

    // Bricks
    for (const b of this.bricks) {
      if (!b.alive) continue;
      ctx.save();
      ctx.shadowBlur = 12;
      ctx.shadowColor = b.color;
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.restore();
    }

    // Paddle
    ctx.save();
    ctx.shadowBlur = 16;
    ctx.shadowColor = "rgba(122,247,255,0.9)";
    ctx.fillStyle = "#7af7ff";
    ctx.fillRect(this.paddle.x - this.paddle.w / 2, this.paddle.y - this.paddle.h / 2, this.paddle.w, this.paddle.h);
    ctx.restore();

    // Ball
    ctx.save();
    ctx.shadowBlur = 12;
    ctx.shadowColor = "rgba(230,235,255,0.9)";
    ctx.fillStyle = "#e6ebff";
    ctx.beginPath();
    ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawPixelText(ctx, `Lives ${this.lives}`, this.width - 10, 22, 16, "#9aa3c9", "right");
    drawPixelText(ctx, `Score ${this.score}`, 10, 22, 16, "#9aa3c9", "left");

    if (this.ball.stuck) {
      drawPixelText(ctx, "Press Space to launch", this.width / 2, this.height * 0.65, 18, "#ffd166", "center");
    }
  }

  onResize(width, height) {
    super.onResize(width, height);
    this.reset();
  }

  getInstructions() {
    return "Move paddle with ←/→ or A/D. Press Space to launch. Clear all bricks.";
  }
}

