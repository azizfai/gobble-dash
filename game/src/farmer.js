// The farmer: Bram, in overalls and a straw hat, pitchfork in hand.
// He chases from the left edge. He is not a timer — he is a character:
// he sprints after every stumble, pauses to scratch his head and look
// around when the turkey pulls away (a breather for the player), and he
// shouts "SPOTTED!" when he closes in.
import { CONFIG } from './config.js';
import { clamp, range } from './random.js';

export class Farmer {
  constructor(rng) {
    this.rng = rng;
    this.reset();
  }

  reset() {
    this.gap = CONFIG.farmerGapStart; // px behind the turkey
    this.surgeTimer = 0;
    this.searchTimer = 0; // standing still, looking around
    this.searchCooldown = range(this.rng, 6, 10);
    this.runPhase = 0;
    this.shout = 0; // "SPOTTED!" display timer
    this.shouted = false; // set once when a new close approach begins
    this.spottedPlayed = false;
  }

  get x() {
    return CONFIG.turkeyX - this.gap;
  }

  get y() {
    return CONFIG.groundY;
  }

  stumbleSurge() {
    this.surgeTimer = CONFIG.farmerSurgeOnStumble;
  }

  update(dt, turkeyStumbling, cleanRunning) {
    this.searchCooldown -= dt;
    if (this.searchTimer > 0) {
      this.searchTimer -= dt;
      // While searching he falls behind — the player's breather.
      this.gap = Math.min(this.gap + 60 * dt, 420);
    } else if (this.searchCooldown <= 0 && cleanRunning && this.gap > 200) {
      this.searchTimer = range(this.rng, 1.2, 2.0);
      this.searchCooldown = range(this.rng, 8, 13);
    }
    if (this.surgeTimer > 0) {
      this.surgeTimer -= dt;
      this.gap = Math.max(CONFIG.farmerGapCatch, this.gap - 90 * dt);
    } else if (this.searchTimer <= 0) {
      // Drift back toward his resting gap when the turkey runs clean.
      this.gap += (CONFIG.farmerGapRest - this.gap) * 0.6 * dt;
    }
    if (turkeyStumbling) this.gap = Math.max(CONFIG.farmerGapCatch, this.gap - 30 * dt);
    this.runPhase += dt * (this.searchTimer > 0 ? 2 : 11);
    if (this.shout > 0) this.shout -= dt;

    const close = this.gap < 130;
    if (close && !this.spottedPlayed) {
      this.shout = 1.1;
      this.shouted = true;
      this.spottedPlayed = true;
    } else if (!close) {
      this.spottedPlayed = false;
    }
  }

  draw(ctx) {
    const x = this.x;
    const y = this.y;
    if (x < -80) return; // off-screen left, still chasing
    ctx.save();
    ctx.translate(x, y);
    const searching = this.searchTimer > 0;
    const legSwing = searching ? 0 : Math.sin(this.runPhase * 2) * 12;
    const bob = searching ? 0 : Math.abs(Math.sin(this.runPhase * 2)) * -3;

    // Legs (overalls).
    ctx.strokeStyle = '#3d5a80';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -46 + bob);
    ctx.lineTo(-4 + legSwing, 0);
    ctx.moveTo(6, -46 + bob);
    ctx.lineTo(6 - legSwing, 0);
    ctx.stroke();

    // Body: green shirt + overalls.
    ctx.fillStyle = '#4a7a3d';
    ctx.beginPath();
    ctx.roundRect(-16, -92 + bob, 34, 50, 8);
    ctx.fill();
    ctx.fillStyle = '#3d5a80';
    ctx.fillRect(-14, -62 + bob, 30, 18);
    ctx.fillStyle = '#c9a227';
    ctx.fillRect(-14, -62 + bob, 30, 4);

    // Arm + pitchfork, pumping as he runs.
    const armSwing = searching ? 0.4 : Math.sin(this.runPhase * 2) * 0.5;
    ctx.save();
    ctx.translate(14, -84 + bob);
    ctx.rotate(0.5 + armSwing * 0.4);
    ctx.strokeStyle = '#e8b88a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(16, 10);
    ctx.stroke();
    // Pitchfork.
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(16, 10);
    ctx.lineTo(44, -34);
    ctx.stroke();
    ctx.strokeStyle = '#c8ccd4';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(44 + i * 5, -34);
      ctx.lineTo(48 + i * 6, -50);
      ctx.stroke();
    }
    ctx.restore();

    // Other arm, swinging.
    ctx.strokeStyle = '#e8b88a';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-14, -84 + bob);
    ctx.lineTo(-26, -66 + bob - armSwing * 8);
    ctx.stroke();

    // Head + straw hat.
    ctx.fillStyle = '#e8b88a';
    ctx.beginPath();
    ctx.arc(2, -104 + bob, 13, 0, Math.PI * 2);
    ctx.fill();
    // Moustache.
    ctx.fillStyle = '#5a3a1a';
    ctx.fillRect(-6, -98 + bob, 16, 4);
    // Eyes: one always on the turkey.
    ctx.fillStyle = '#1d1d1d';
    ctx.beginPath();
    ctx.arc(6, -107 + bob, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-2, -107 + bob, 2, 0, Math.PI * 2);
    ctx.fill();
    // Straw hat.
    ctx.fillStyle = '#c9a227';
    ctx.beginPath();
    ctx.ellipse(2, -114 + bob, 22, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(2, -118 + bob, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6a3a';
    ctx.fillRect(-11, -116 + bob, 26, 3);

    if (searching) {
      // "Where did that bird go?!" — hand shading his eyes.
      ctx.strokeStyle = '#e8b88a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(14, -100 + bob);
      ctx.lineTo(24, -108 + bob);
      ctx.stroke();
    }
    ctx.restore();

    if (this.shout > 0) {
      ctx.save();
      ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#7a1d1d';
      ctx.fillStyle = '#ffe08a';
      const label = 'SPOTTED!';
      ctx.strokeText(label, x + 10, y - 150);
      ctx.fillText(label, x + 10, y - 150);
      ctx.restore();
    }
  }
}
