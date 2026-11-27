// Gobble Dash — a turkey escape game.
// Giblet the turkey runs from Farmer Bram, from the farmyard through the
// barn to the kitchen, dodging ovens and carving knives, until the forest
// 1500 m away. Title screen, HUD (score / distance / lives), a farmer who
// chases, searches and corners, and caught / escaped end screens + restart.
// Keyboard (arrows/WASD + Space to jump, Shift to dash, Down to slide,
// P pause, M mute, R restart) and mouse (buttons, click to jump).
import { CONFIG, PALETTE } from './config.js';
import { clamp, makeRng } from './random.js';
import { SoundBank } from './audio.js';
import { Input, inRect } from './input.js';
import { Turkey } from './turkey.js';
import { Farmer } from './farmer.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { applyShot } from './shots.js';

const START_BUTTON = { x: 490, y: 560, w: 300, h: 64 };
const AGAIN_BUTTON = { x: 490, y: 540, w: 300, h: 64 };

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.sounds = new SoundBank();
    this.renderer = new Renderer(this.ctx);
    this.world = new World(20261127);
    this.turkey = new Turkey();
    this.farmer = new Farmer(makeRng(77));
    this.state = 'title'; // title | playing | caught | escaped
    this.time = 0;
    this.lives = CONFIG.livesStart;
    this.pickupScore = 0;
    this.pickupCounts = { corn: 0, feather: 0, chili: 0 };
    this.runTimeSec = 0;
    this.paused = false;
    this.frozen = false; // screenshot mode: render once, never advance
    this.stageBonusPaid = new Set();
    this.endStats = null;
    this.best = 0;
    try {
      this.best = Number(window.localStorage.getItem('gobble-dash-best') || 0) || 0;
    } catch {
      this.best = 0;
    }
    this.shake = 0;
  }

  get score() {
    return Math.floor(this.world.distanceM) * CONFIG.scorePerMetre + this.pickupScore;
  }

  get distanceM() {
    return this.world.distanceM;
  }

  startRun(seedDistance = 0) {
    this.world.reset();
    this.world.rng = makeRng(20261127 + Math.floor(seedDistance));
    this.turkey.reset();
    this.farmer.reset();
    this.state = 'playing';
    this.lives = CONFIG.livesStart;
    this.pickupScore = 0;
    this.pickupCounts = { corn: 0, feather: 0, chili: 0 };
    this.runTimeSec = 0;
    this.paused = false;
    this.stageBonusPaid = new Set([0]);
    this.endStats = null;
    this.shake = 0;
    this.sounds.ensure();
    this.sounds.gobble();
  }

  start() {
    this.startRun(0);
  }

  endRun(escaped) {
    this.state = escaped ? 'escaped' : 'caught';
    this.endStats = {
      score: this.score,
      distanceM: Math.floor(this.distanceM),
      corn: this.pickupCounts.corn,
      feathers: this.pickupCounts.feather,
      timeSec: Math.floor(this.runTimeSec),
    };
    if (this.score > this.best) {
      this.best = this.score;
      try {
        window.localStorage.setItem('gobble-dash-best', String(this.best));
      } catch { /* storage unavailable — best score just isn't kept */ }
    }
    if (escaped) this.sounds.escaped();
    else this.sounds.caught();
  }

  // ---------- Update ----------
  update(dt) {
    this.time += dt;
    if (this.state !== 'playing' || this.paused) return;
    this.runTimeSec += dt;

    const actions = this.input.takeActions();
    const clicks = this.input.takeClicks();
    if (actions.has('pause')) this.paused = true;
    if (actions.has('mute')) this.sounds.toggleMute();
    if (actions.has('jump')) this.turkey.jump(this.sounds);
    if (actions.has('dash')) {
      if (this.turkey.dash(this.sounds)) {
        this.farmer.gap = Math.min(420, this.farmer.gap + CONFIG.farmerGapDashGain);
      }
    }
    if (clicks.length > 0) this.turkey.jump(this.sounds);

    const dashing = this.turkey.dashTimer > 0;
    const speed = this.world.speed * (dashing ? CONFIG.dashSpeed / this.world.speed : 1);
    this.turkey.update(dt, speed, this.input.sliding());
    this.world.update(dt, dashing);

    // Stage bonus + fanfare on entering a new stage.
    const stage = this.world.stageIndex;
    if (!this.stageBonusPaid.has(stage)) {
      this.stageBonusPaid.add(stage);
      this.pickupScore += CONFIG.scoreStageBonus;
      this.sounds.stageClear();
    }

    // Farmer chase.
    const cleanRunning = this.turkey.stumbleTimer <= 0 && this.turkey.invulnerable <= 0;
    this.farmer.update(dt, this.turkey.stumbleTimer > 0, cleanRunning);
    if (this.farmer.gap <= CONFIG.farmerGapCatch) {
      this.turkey.dead = true;
      this.endRun(false);
      return;
    }
    if (this.farmer.shouted) {
      this.farmer.shouted = false;
      this.sounds.spotted();
    }

    // Obstacle collisions (obstacle boxes are world-x; convert to screen-x).
    const tbox = this.turkey.box;
    for (const o of this.world.obstacles) {
      const box = this.world.boxOf(o);
      if (!box || o.hit) continue;
      const sbox = { x: box.x - this.world.cameraX, y: box.y, w: box.w, h: box.h };
      if (this.overlaps(tbox, sbox)) {
        if (this.turkey.invulnerable > 0) continue;
        o.hit = true;
        this.lives -= 1;
        this.turkey.stumble();
        this.farmer.stumbleSurge();
        this.world.burstFeathers(this.turkey.x, this.turkey.y - 40);
        this.shake = 0.35;
        this.sounds.hit();
        if (this.lives <= 0) {
          this.endRun(false);
          return;
        }
      }
    }

    // Pickups.
    for (const p of this.world.pickups) {
      if (p.taken) continue;
      const dx = p.x - (this.world.cameraX + this.turkey.x);
      const dy = p.y - (this.turkey.y - 40);
      if (Math.abs(dx) < 46 && Math.abs(dy) < 60) {
        p.taken = true;
        if (p.kind === 'corn') {
          this.pickupScore += CONFIG.scoreCorn;
          this.pickupCounts.corn += 1;
          this.sounds.pickup();
        } else if (p.kind === 'feather') {
          this.pickupScore += CONFIG.scoreFeather;
          this.pickupCounts.feather += 1;
          this.sounds.feather();
        } else if (p.kind === 'chili') {
          this.pickupScore += CONFIG.scoreChili;
          this.pickupCounts.chili += 1;
          this.farmer.gap = Math.min(420, this.farmer.gap + CONFIG.farmerGapChiliGain);
          this.sounds.chili();
        }
      }
    }

    if (this.shake > 0) this.shake -= dt;
    if (this.world.finished) {
      this.pickupScore += 1000; // escape bonus
      this.endRun(true);
    }
  }

  overlaps(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  // ---------- Title / end input ----------
  handleMenuInput() {
    const actions = this.input.takeActions();
    const clicks = this.input.takeClicks();
    if (actions.has('mute')) this.sounds.toggleMute();
    if (this.state === 'title') {
      if (actions.has('start') || actions.has('jump')) {
        this.sounds.click();
        this.start();
        return;
      }
      for (const c of clicks) {
        if (inRect(c, START_BUTTON)) {
          this.sounds.click();
          this.start();
          return;
        }
        this.sounds.ensure();
      }
    } else if (this.state === 'caught' || this.state === 'escaped') {
      if (actions.has('restart') || actions.has('start') || actions.has('jump')) {
        this.sounds.click();
        this.start();
        return;
      }
      for (const c of clicks) {
        if (inRect(c, AGAIN_BUTTON)) {
          this.sounds.click();
          this.start();
          return;
        }
      }
    }
    if (actions.has('pause') && this.state === 'playing') this.paused = false;
  }

  // ---------- Render ----------
  render() {
    const { ctx } = this;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake * 30, (Math.random() - 0.5) * this.shake * 20);
    }
    if (this.state === 'title') {
      this.renderTitle();
    } else if (this.state === 'escaped') {
      this.renderEscaped();
    } else {
      this.renderWorld();
      if (this.state === 'caught') this.renderCaught();
    }
    ctx.restore();
  }

  renderWorld() {
    const r = this.renderer;
    const stage = this.world.stageIndex;
    r.drawSky(stage, this.time);
    r.drawFarHills(this.world.cameraX, stage);
    r.drawGround(this.world.cameraX, stage, this.time);
    r.drawMidScenery(this.world.cameraX, stage);
    for (const o of this.world.obstacles) r.drawObstacle(o, this.world.cameraX, this.time);
    for (const p of this.world.pickups) r.drawPickup(p, this.world.cameraX, this.time);
    r.drawParticles(this.world.particles, this.world.cameraX);
    this.farmer.draw(this.ctx);
    this.turkey.draw(this.ctx);
    r.drawHud({
      score: this.score,
      distanceM: this.distanceM,
      lives: this.lives,
      stage: this.world.stage(),
      dashCooldown: Math.max(0, this.turkey.dashCooldown),
      farmerGap: this.farmer.gap,
      muted: this.sounds.muted,
      paused: this.paused,
    });
    const bannerAlpha = clamp(this.world.stageBanner / 0.6, 0, 1) * (this.world.stageBanner > 1.8 ? (2.4 - this.world.stageBanner) / 0.6 : 1);
    if (this.world.stageBanner > 0) r.drawStageBanner(this.world.stageBannerText, bannerAlpha);
  }

  renderTitle() {
    const r = this.renderer;
    const { ctx } = this;
    r.drawSky(0, this.time);
    r.drawFarHills(0, 0);
    r.drawGround(0, 0, this.time);
    r.drawMidScenery(0, 0);
    // The chase, frozen mid-stride: farmer closing in from the left.
    this.farmer.gap = 210;
    this.farmer.runPhase = 1.1;
    this.farmer.draw(ctx);
    // Big hero turkey.
    ctx.save();
    ctx.translate(660, 520);
    ctx.scale(2.1, 2.1);
    const t = this.turkey;
    const ox = t.x;
    const oy = t.y;
    t.x = 0;
    t.y = 0;
    t.onGround = true;
    t.runPhase = 2.0;
    t.draw(ctx);
    t.x = ox;
    t.y = oy;
    ctx.restore();

    // Title.
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 92px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#5a2d0c';
    ctx.fillStyle = '#fff3d6';
    ctx.strokeText('GOBBLE DASH', 640, 150);
    ctx.fillText('GOBBLE DASH', 640, 150);
    ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffd23d';
    ctx.fillText('A turkey\'s great Thanksgiving escape', 640, 198);
    ctx.font = '21px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#fff3d6';
    ctx.fillText('Farmer Bram is coming for dinner. Outrun him 1500 m to the forest —', 640, 250);
    ctx.fillText('jump the fences, dodge the ovens and the carving knives!', 640, 280);

    // Start button.
    const pulse = 1 + Math.sin(this.time * 4) * 0.04;
    ctx.save();
    ctx.translate(640, 592);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.roundRect(-150, -32, 300, 64, 14);
    ctx.fill();
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px "Trebuchet MS", sans-serif';
    ctx.fillText('▶  START THE RUN', 0, 10);
    ctx.restore();

    ctx.font = '19px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffe9c4';
    ctx.fillText('SPACE / ↑ jump (twice in the air)  •  ↓ slide  •  SHIFT dash  •  P pause  •  M sound', 640, 648);
    if (this.best > 0) {
      ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
      ctx.fillStyle = '#ffd23d';
      ctx.fillText(`Best escape score: ${this.best}`, 640, 678);
    }
    ctx.restore();
  }

  renderCaught() {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(20, 8, 2, 0.55)';
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
    this.renderer.drawCenterPanel([
      { text: 'CAUGHT!', font: 'bold 64px "Trebuchet MS", sans-serif', color: '#ff8a7a', gap: 76 },
      { text: 'Farmer Bram got you. Dinner is served...', font: '22px "Trebuchet MS", sans-serif', color: '#fff3d6', gap: 44 },
      { text: `Score ${this.endStats.score}  •  Distance ${this.endStats.distanceM} m of 1500 m`, font: 'bold 24px "Trebuchet MS", sans-serif', color: '#ffd23d', gap: 40 },
      { text: `Corn ${this.endStats.corn}  •  Feathers ${this.endStats.feathers}  •  Time ${this.endStats.timeSec}s`, font: '20px "Trebuchet MS", sans-serif', color: '#ffe9c4', gap: 40 },
      { text: `Best score: ${this.best}`, font: '20px "Trebuchet MS", sans-serif', color: '#ffe9c4', gap: 64 },
      { text: 'Press R or click below to run again', font: '20px "Trebuchet MS", sans-serif', color: '#fff3d6', gap: 0 },
    ], '#e63946');
    this.drawAgainButton();
    ctx.restore();
  }

  renderEscaped() {
    const r = this.renderer;
    const { ctx } = this;
    // Forest backdrop: deep green dusk, dense pines.
    const g = ctx.createLinearGradient(0, 0, 0, CONFIG.height);
    g.addColorStop(0, '#1d4a2a');
    g.addColorStop(0.6, '#2a6b35');
    g.addColorStop(1, '#12351d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
    for (let i = 0; i < 14; i++) {
      const tx = ((i * 173 + 60) % 1400) - 60;
      this.drawPine(tx, 640 - (i % 3) * 40, 1.1 + (i % 3) * 0.35);
    }
    ctx.fillStyle = '#0e2c17';
    ctx.fillRect(0, CONFIG.groundY, CONFIG.width, CONFIG.height - CONFIG.groundY);
    // Free turkey, mid-celebration, beside the panel.
    ctx.save();
    ctx.translate(140, 520);
    ctx.scale(1.5, 1.5);
    const t = this.turkey;
    const ox = t.x;
    const oy = t.y;
    t.x = 0;
    t.y = 0;
    t.onGround = false;
    t.runPhase = 3.0;
    t.draw(ctx);
    t.x = ox;
    t.y = oy;
    ctx.restore();
    this.renderer.drawCenterPanel([
      { text: 'ESCAPED!', font: 'bold 64px "Trebuchet MS", sans-serif', color: '#7bc96f', gap: 76 },
      { text: 'Giblet made it to the forest. No turkey dinner this year!', font: '22px "Trebuchet MS", sans-serif', color: '#fff3d6', gap: 44 },
      { text: `Score ${this.endStats.score}  •  1500 m in ${this.endStats.timeSec}s`, font: 'bold 24px "Trebuchet MS", sans-serif', color: '#ffd23d', gap: 40 },
      { text: `Corn ${this.endStats.corn}  •  Feathers ${this.endStats.feathers}`, font: '20px "Trebuchet MS", sans-serif', color: '#ffe9c4', gap: 40 },
      { text: `Best score: ${this.best}`, font: '20px "Trebuchet MS", sans-serif', color: '#ffe9c4', gap: 64 },
      { text: 'Press R or click below to run again', font: '20px "Trebuchet MS", sans-serif', color: '#fff3d6', gap: 0 },
    ], '#7bc96f');
    this.drawAgainButton();
    r.drawParticles(this.world.particles, this.world.cameraX);
  }

  drawPine(x, baseY, scale) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#3d2c17';
    ctx.fillRect(-5, -40, 10, 40);
    ctx.fillStyle = '#1d5c2e';
    for (let i = 0; i < 3; i++) {
      const w = 70 - i * 18;
      const y = -30 - i * 42;
      ctx.beginPath();
      ctx.moveTo(-w / 2, y + 34);
      ctx.lineTo(0, y - 30);
      ctx.lineTo(w / 2, y + 34);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawAgainButton() {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.roundRect(AGAIN_BUTTON.x, AGAIN_BUTTON.y, AGAIN_BUTTON.w, AGAIN_BUTTON.h, 14);
    ctx.fill();
    ctx.strokeStyle = '#fff3d6';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('↻  RUN AGAIN  (R)', 640, AGAIN_BUTTON.y + 42);
    ctx.restore();
  }

  // ---------- Main loop ----------
  frame(now) {
    const dt = clamp((now - (this.lastNow ?? now)) / 1000, 0, 0.05);
    this.lastNow = now;
    if (this.state === 'playing') {
      if (this.paused) this.handleMenuInput();
      else this.update(dt);
    } else {
      this.handleMenuInput();
      if (this.state === 'title') this.time += dt;
    }
    this.render();
    if (!this.frozen) window.requestAnimationFrame((t) => this.frame(t));
  }

  run() {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    if (shot) {
      this.sounds.ensure();
      applyShot(this, shot);
      this.render();
      window.__game = this;
      document.title = `Gobble Dash — shot ${shot}`;
      return;
    }
    window.__game = this;
    window.requestAnimationFrame((t) => this.frame(t));
  }
}
