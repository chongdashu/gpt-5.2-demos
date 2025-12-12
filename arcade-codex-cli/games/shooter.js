import { BaseGame } from "./base.js";
import { clamp, rand, drawPixelText } from "./utils.js";

export class ShooterGame extends BaseGame {
  init(engine) {
    super.init(engine);
    this.reset();
  }

  reset() {
    this.player = {
      x: this.width / 2,
      y: this.height - 50,
      w: 28,
      h: 20,
      speed: 420,
    };
    this.bullets = [];
    this.enemies = [];
    this.cooldown = 0;
    this.spawnTimer = 0;
    this.spawnEvery = 0.9;
    this.score = 0;
    this.engine.setScore(0);
  }

  update(dt, keysDown) {
    const left = keysDown.has("ArrowLeft") || keysDown.has("KeyA");
    const right = keysDown.has("ArrowRight") || keysDown.has("KeyD");
    if (left) this.player.x -= this.player.speed * dt;
    if (right) this.player.x += this.player.speed * dt;
    this.player.x = clamp(this.player.x, 20, this.width - 20);

    this.cooldown -= dt;
    if (keysDown.has("Space") && this.cooldown <= 0) {
      this.cooldown = 0.18;
      this.bullets.push({
        x: this.player.x,
        y: this.player.y - this.player.h,
        vy: -640,
      });
    }

    // Bullets
    this.bullets.forEach((b) => (b.y += b.vy * dt));
    this.bullets = this.bullets.filter((b) => b.y > -20);

    // Spawn enemies
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = this.spawnEvery;
      this.spawnEvery = Math.max(0.35, this.spawnEvery * 0.985);
      const size = rand(18, 34);
      this.enemies.push({
        x: rand(20, this.width - 20),
        y: -size,
        r: size / 2,
        vy: rand(60, 140) + this.score * 0.2,
        wobble: rand(0.8, 1.6),
        t: rand(0, Math.PI * 2),
      });
    }

    // Enemies
    for (const e of this.enemies) {
      e.t += dt * e.wobble;
      e.x += Math.sin(e.t) * 40 * dt;
      e.y += e.vy * dt;
      if (e.y - e.r > this.height + 10) {
        this.engine.endGame("An enemy slipped past!");
        return;
      }
    }

    // Collisions: bullets vs enemies
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      for (let j = this.bullets.length - 1; j >= 0; j--) {
        const b = this.bullets[j];
        const dx = b.x - e.x;
        const dy = b.y - e.y;
        if (dx * dx + dy * dy < (e.r + 2) ** 2) {
          this.enemies.splice(i, 1);
          this.bullets.splice(j, 1);
          this.score += 5;
          this.engine.setScore(this.score);
          break;
        }
      }
    }

    // Collisions: enemies vs player
    const px = this.player.x;
    const py = this.player.y;
    for (const e of this.enemies) {
      if (
        e.x + e.r > px - this.player.w &&
        e.x - e.r < px + this.player.w &&
        e.y + e.r > py - this.player.h &&
        e.y - e.r < py + this.player.h
      ) {
        this.engine.endGame("Ship destroyed");
        return;
      }
    }
  }

  render(ctx) {
    ctx.fillStyle = "#02030a";
    ctx.fillRect(0, 0, this.width, this.height);

    // Stars
    ctx.fillStyle = "rgba(230,235,255,0.08)";
    for (let i = 0; i < 80; i++) {
      const x = (i * 97) % this.width;
      const y = (i * 151) % this.height;
      ctx.fillRect(x, y, 2, 2);
    }

    // Player ship
    ctx.save();
    ctx.translate(this.player.x, this.player.y);
    ctx.shadowBlur = 16;
    ctx.shadowColor = "rgba(122,247,255,0.9)";
    ctx.fillStyle = "#7af7ff";
    ctx.beginPath();
    ctx.moveTo(0, -this.player.h);
    ctx.lineTo(this.player.w, this.player.h);
    ctx.lineTo(0, this.player.h * 0.4);
    ctx.lineTo(-this.player.w, this.player.h);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Bullets
    ctx.save();
    ctx.shadowBlur = 8;
    ctx.shadowColor = "rgba(155,255,122,0.9)";
    ctx.fillStyle = "#9bff7a";
    this.bullets.forEach((b) => {
      ctx.fillRect(b.x - 2, b.y - 8, 4, 10);
    });
    ctx.restore();

    // Enemies
    this.enemies.forEach((e) => {
      ctx.save();
      ctx.shadowBlur = 14;
      ctx.shadowColor = "rgba(255,106,213,0.9)";
      ctx.fillStyle = "#ff6ad5";
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    drawPixelText(ctx, `Score ${this.score}`, 10, 22, 16, "#9aa3c9", "left");
  }

  onResize(width, height) {
    super.onResize(width, height);
    this.reset();
  }

  getInstructions() {
    return "Move left/right, shoot with Space. Don’t let enemies reach the bottom.";
  }
}

