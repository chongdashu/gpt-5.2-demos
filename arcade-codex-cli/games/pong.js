import { BaseGame } from "./base.js";
import { clamp, drawPixelText } from "./utils.js";

export class PongGame extends BaseGame {
  init(engine) {
    super.init(engine);
    this.reset();
  }

  reset() {
    this.paddleH = Math.max(70, this.height * 0.18);
    this.paddleW = 12;
    this.ballR = 7;
    this.playerY = this.height / 2 - this.paddleH / 2;
    this.aiY = this.playerY;
    this.playerScore = 0;
    this.aiScore = 0;
    this.speed = 380;
    this.serve(Math.random() < 0.5 ? 1 : -1);
    this.engine.setScore(0);
  }

  serve(dir) {
    this.ball = { x: this.width / 2, y: this.height / 2, vx: dir * this.speed, vy: (Math.random() * 2 - 1) * this.speed * 0.6 };
  }

  update(dt, keysDown) {
    const up = keysDown.has("ArrowUp") || keysDown.has("KeyW");
    const down = keysDown.has("ArrowDown") || keysDown.has("KeyS");
    const paddleSpeed = 420;
    if (up) this.playerY -= paddleSpeed * dt;
    if (down) this.playerY += paddleSpeed * dt;
    this.playerY = clamp(this.playerY, 0, this.height - this.paddleH);

    // AI follows ball with lag
    const targetY = this.ball.y - this.paddleH / 2;
    this.aiY += (targetY - this.aiY) * Math.min(1, dt * 2.6);
    this.aiY = clamp(this.aiY, 0, this.height - this.paddleH);

    // Ball
    this.ball.x += this.ball.vx * dt;
    this.ball.y += this.ball.vy * dt;

    if (this.ball.y < this.ballR || this.ball.y > this.height - this.ballR) {
      this.ball.vy *= -1;
      this.ball.y = clamp(this.ball.y, this.ballR, this.height - this.ballR);
    }

    const leftX = 24;
    const rightX = this.width - 24 - this.paddleW;
    // Player collision
    if (this.ball.vx < 0 && this.ball.x - this.ballR <= leftX + this.paddleW) {
      if (this.ball.y >= this.playerY && this.ball.y <= this.playerY + this.paddleH) {
        const t = (this.ball.y - this.playerY) / this.paddleH - 0.5;
        this.ball.vx *= -1.05;
        this.ball.vy = t * this.speed * 1.4;
        this.ball.x = leftX + this.paddleW + this.ballR;
      }
    }
    // AI collision
    if (this.ball.vx > 0 && this.ball.x + this.ballR >= rightX) {
      if (this.ball.y >= this.aiY && this.ball.y <= this.aiY + this.paddleH) {
        const t = (this.ball.y - this.aiY) / this.paddleH - 0.5;
        this.ball.vx *= -1.05;
        this.ball.vy = t * this.speed * 1.4;
        this.ball.x = rightX - this.ballR;
      }
    }

    // Scoring
    if (this.ball.x < -20) {
      this.aiScore++;
      if (this.aiScore >= 7) {
        this.engine.endGame("AI wins 7–" + this.playerScore);
        return;
      }
      this.serve(1);
    } else if (this.ball.x > this.width + 20) {
      this.playerScore++;
      this.engine.setScore(this.playerScore);
      if (this.playerScore >= 7) {
        this.engine.endGame("You win 7–" + this.aiScore);
        return;
      }
      this.serve(-1);
    }
  }

  render(ctx) {
    ctx.fillStyle = "#02030a";
    ctx.fillRect(0, 0, this.width, this.height);

    // Midline
    ctx.strokeStyle = "rgba(122,247,255,0.25)";
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.moveTo(this.width / 2, 0);
    ctx.lineTo(this.width / 2, this.height);
    ctx.stroke();
    ctx.setLineDash([]);

    const leftX = 24;
    const rightX = this.width - 24 - this.paddleW;

    ctx.save();
    ctx.shadowBlur = 16;
    ctx.shadowColor = "rgba(122,247,255,0.9)";
    ctx.fillStyle = "#7af7ff";
    ctx.fillRect(leftX, this.playerY, this.paddleW, this.paddleH);
    ctx.shadowColor = "rgba(255,106,213,0.9)";
    ctx.fillRect(rightX, this.aiY, this.paddleW, this.paddleH);
    ctx.restore();

    ctx.save();
    ctx.shadowBlur = 14;
    ctx.shadowColor = "rgba(230,235,255,0.9)";
    ctx.fillStyle = "#e6ebff";
    ctx.beginPath();
    ctx.arc(this.ball.x, this.ball.y, this.ballR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawPixelText(ctx, String(this.playerScore), this.width * 0.42, 40, 28, "#e6ebff", "center");
    drawPixelText(ctx, String(this.aiScore), this.width * 0.58, 40, 28, "#e6ebff", "center");
  }

  onResize(width, height) {
    super.onResize(width, height);
    this.reset();
  }

  getInstructions() {
    return "Classic Pong. Move your paddle with ↑/↓ or W/S. First to 7 wins.";
  }
}

