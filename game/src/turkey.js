// The player: Giblet the turkey. Runs, jumps (twice), slides under low
// danger and dashes. All art is drawn in code — a plump brown body, fanned
// tail, red wattle and flapping wings — with a run cycle and squash on land.
import { CONFIG } from './config.js';
import { clamp, easeOut } from './random.js';

export class Turkey {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = CONFIG.turkeyX;
    this.y = CONFIG.groundY; // feet on the ground
    this.vy = 0;
    this.onGround = true;
    this.jumps = 0; // jumps used since leaving the ground (max 2)
    this.sliding = false;
    this.slideTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnerable = 0;
    this.stumbleTimer = 0;
    this.runPhase = 0; // run-cycle animation clock
    this.squash = 0; // landing squash, 1 -> 0
    this.dead = false;
  }

  get width() { return this.sliding ? 78 : 62; }
  get height() { return this.sliding ? 42 : 78; }

  get box() {
    // Collision box, slightly forgiving.
    return {
      x: this.x - this.width / 2 + 8,
      y: this.y - this.height + 6,
      w: this.width - 16,
      h: this.height - 8,
    };
  }

  jump(sounds) {
    if (this.jumps >= 2 || this.sliding) return false;
    if (this.jumps === 0) {
      this.vy = CONFIG.jumpVelocity;
      sounds.jump();
    } else {
      this.vy = CONFIG.doubleJumpVelocity;
      sounds.doubleJump();
    }
    this.jumps += 1;
    this.onGround = false;
    return true;
  }

  startSlide() {
    if (!this.onGround || this.sliding) return;
    this.sliding = true;
    this.slideTimer = CONFIG.slideTime;
  }

  dash(sounds) {
    if (this.dashCooldown > 0 || this.dashTimer > 0) return false;
    this.dashTimer = CONFIG.dashTime;
    this.dashCooldown = CONFIG.dashCooldown;
    sounds.dash();
    return true;
  }

  stumble() {
    this.stumbleTimer = CONFIG.stumbleSlowTime;
    this.invulnerable = CONFIG.invulnerableTime;
    this.sliding = false;
  }

  update(dt, speed, slidingHeld) {
    this.runPhase += dt * (this.onGround ? speed / 34 : 6);
    if (this.squash > 0) this.squash = Math.max(0, this.squash - dt * 5);
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.dashTimer > 0) this.dashTimer -= dt;
    if (this.invulnerable > 0) this.invulnerable -= dt;
    if (this.stumbleTimer > 0) this.stumbleTimer -= dt;

    if (slidingHeld && this.onGround && !this.sliding) this.startSlide();
    if (this.sliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0 || !this.onGround) this.sliding = false;
    }

    if (!this.onGround) {
      this.vy += CONFIG.gravity * dt;
      this.y += this.vy * dt;
      if (this.y >= CONFIG.groundY) {
        this.y = CONFIG.groundY;
        this.vy = 0;
        this.onGround = true;
        this.jumps = 0;
        this.squash = 1;
      }
    }
    this.y = clamp(this.y, 120, CONFIG.groundY);
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    // Blink while invulnerable.
    if (this.invulnerable > 0 && Math.floor(this.invulnerable * 12) % 2 === 0) {
      ctx.globalAlpha = 0.35;
    }
    const squashY = 1 - this.squash * 0.18;
    const squashX = 1 + this.squash * 0.18;
    ctx.scale(squashX, squashY);
    const bob = this.onGround ? Math.sin(this.runPhase * 2) * 2 : 0;
    const legSwing = this.onGround ? Math.sin(this.runPhase * 2) * 10 : 6;

    if (this.sliding) {
      this.drawSliding(ctx, legSwing);
    } else {
      this.drawRunning(ctx, bob, legSwing);
    }
    ctx.restore();
  }

  drawRunning(ctx, bob, legSwing) {
    // Tail feathers, fanned.
    ctx.save();
    ctx.translate(-26, -46 + bob);
    ctx.rotate(-0.5);
    for (let i = 0; i < 5; i++) {
      const a = -0.9 + i * 0.45;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = i % 2 ? '#7a4a22' : '#5d3718';
      ctx.beginPath();
      ctx.ellipse(-16, 0, 20, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c98a4b';
      ctx.beginPath();
      ctx.ellipse(-30, 0, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // Legs.
    ctx.strokeStyle = '#f2a007';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -18);
    ctx.lineTo(-6 + legSwing, 0);
    ctx.moveTo(8, -18);
    ctx.lineTo(8 - legSwing, 0);
    ctx.stroke();

    // Body.
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.ellipse(0, -42 + bob, 34, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a86f3c';
    ctx.beginPath();
    ctx.ellipse(2, -36 + bob, 26, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    // Wing, flapping.
    const flap = this.onGround ? Math.sin(this.runPhase * 2) * 0.25 : -0.7;
    ctx.save();
    ctx.translate(-4, -44 + bob);
    ctx.rotate(flap);
    ctx.fillStyle = '#6b4420';
    ctx.beginPath();
    ctx.ellipse(-8, 0, 18, 10, -0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Neck + head.
    ctx.fillStyle = '#d97b4f';
    ctx.beginPath();
    ctx.ellipse(26, -72 + bob, 9, 16, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(30, -88 + bob, 12, 0, Math.PI * 2);
    ctx.fill();
    // Wattle.
    ctx.fillStyle = '#d92b2b';
    ctx.beginPath();
    ctx.ellipse(36, -80 + bob, 4, 8, 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Beak.
    ctx.fillStyle = '#f2a007';
    ctx.beginPath();
    ctx.moveTo(40, -90 + bob);
    ctx.lineTo(52, -86 + bob);
    ctx.lineTo(40, -82 + bob);
    ctx.closePath();
    ctx.fill();
    // Eye — wide, panicked, always looking back at the farmer.
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(28, -91 + bob, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d1d1d';
    ctx.beginPath();
    ctx.arc(26.5, -91 + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  drawSliding(ctx, legSwing) {
    // Low, stretched-out slide: body horizontal, legs tucked, tail up.
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath();
    ctx.ellipse(0, -20, 40, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a86f3c';
    ctx.beginPath();
    ctx.ellipse(4, -16, 30, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail up behind.
    ctx.fillStyle = '#5d3718';
    ctx.beginPath();
    ctx.ellipse(-38, -30, 16, 7, -0.7, 0, Math.PI * 2);
    ctx.fill();
    // Head forward, low.
    ctx.fillStyle = '#d97b4f';
    ctx.beginPath();
    ctx.arc(40, -30, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2a007';
    ctx.beginPath();
    ctx.moveTo(49, -32);
    ctx.lineTo(60, -28);
    ctx.lineTo(49, -25);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(38, -33, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d1d1d';
    ctx.beginPath();
    ctx.arc(36.5, -33, 2, 0, Math.PI * 2);
    ctx.fill();
    // Dust puffs.
    ctx.fillStyle = 'rgba(190, 150, 100, 0.5)';
    ctx.beginPath();
    ctx.arc(-44, -4, 6 + Math.sin(legSwing) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
}
