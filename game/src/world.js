// The world: distance, stages, obstacles, pickups and particles.
// The turkey stays near x=300 on screen; the world scrolls left under it.
// Everything is placed in world pixels; screen x = worldX - cameraX.
import { CONFIG } from './config.js';
import { clamp, makeRng, pick, range } from './random.js';

export const OBSTACLE_KINDS = ['fence', 'hay', 'oven', 'knife'];

export class World {
  constructor(seed = 20261127) {
    this.rng = makeRng(seed);
    this.reset();
  }

  reset() {
    this.distancePx = 0;
    this.cameraX = 0;
    this.obstacles = [];
    this.pickups = [];
    this.particles = [];
    this.nextSpawnX = 900;
    this.stageIndex = 0;
    this.stageBanner = 0;
    this.stageBannerText = '';
    this.leafTimer = 0;
    this.finished = false;
  }

  get distanceM() {
    return this.distancePx / 10;
  }

  get speed() {
    return Math.min(
      CONFIG.runSpeedMax,
      CONFIG.runSpeedStart + this.distanceM * CONFIG.speedGainPerMetre * 10,
    );
  }

  stageAt(m) {
    for (let i = 0; i < CONFIG.stages.length; i++) {
      if (m >= CONFIG.stages[i].from && m < CONFIG.stages[i].to) return i;
    }
    return CONFIG.stages.length - 1;
  }

  stage() {
    return CONFIG.stages[this.stageIndex];
  }

  // ---- Spawning ----
  spawnPattern() {
    const x = this.nextSpawnX;
    const stage = this.stageIndex;
    const r = this.rng;
    const roll = r();

    if (stage === 0) {
      if (roll < 0.3) this.addObstacle('fence', x);
      else if (roll < 0.55) this.addObstacle('hay', x);
      else if (roll < 0.7) { this.addObstacle('fence', x); this.addObstacle('hay', x + 150); }
      else if (roll < 0.82) this.addObstacle('knife', x);
      else this.addCornArc(x, 0);
    } else if (stage === 1) {
      if (roll < 0.22) this.addObstacle('fence', x);
      else if (roll < 0.42) this.addObstacle('knife', x);
      else if (roll < 0.58) this.addObstacle('oven', x);
      else if (roll < 0.74) { this.addObstacle('hay', x); this.addObstacle('knife', x + 190); }
      else if (roll < 0.88) this.addObstacle('hay', x);
      else this.addCornArc(x, 1);
    } else {
      if (roll < 0.3) this.addObstacle('oven', x);
      else if (roll < 0.52) this.addObstacle('knife', x);
      else if (roll < 0.68) { this.addObstacle('oven', x); this.addObstacle('knife', x + 210); }
      else if (roll < 0.84) { this.addObstacle('fence', x); this.addObstacle('oven', x + 200); }
      else this.addCornArc(x, 2);
    }

    // Bonus pickups scattered between obstacles.
    if (r() < CONFIG.cornArcChance) this.addCornArc(x + range(r, 240, 420), stage);
    if (r() < CONFIG.featherChance) this.addPickup('feather', x + range(r, 120, 300), CONFIG.groundY - 250);
    if (r() < CONFIG.chiliChance) this.addPickup('chili', x + range(r, 60, 260), CONFIG.groundY - 40);

    const gap = range(r, CONFIG.obstacleGapMin, CONFIG.obstacleGapMax) + this.speed * 0.12;
    this.nextSpawnX = x + gap;
  }

  addObstacle(kind, worldX) {
    const base = { kind, x: worldX, passed: false, hit: false };
    if (kind === 'fence') Object.assign(base, { w: 26, h: 66, y: CONFIG.groundY - 66 });
    if (kind === 'hay') Object.assign(base, { w: 74, h: 48, y: CONFIG.groundY - 48 });
    if (kind === 'oven') Object.assign(base, { w: 96, h: 118, y: CONFIG.groundY - 118, glow: this.rng() * 6 });
    if (kind === 'knife') {
      Object.assign(base, {
        w: 26, h: 120, y: -140, // starts above the screen, falls in
        state: 'telegraph', timer: 0.55, vy: 0, stuck: 0,
      });
    }
    this.obstacles.push(base);
  }

  addCornArc(worldX, stage) {
    const baseY = CONFIG.groundY - 92 - stage * 8;
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      this.addPickup('corn', worldX + i * 42, baseY - Math.sin(t * Math.PI) * 70);
    }
  }

  addPickup(kind, worldX, y) {
    this.pickups.push({ kind, x: worldX, y, taken: false, bob: this.rng() * 6 });
  }

  // ---- Update ----
  update(dt, dashing) {
    const speed = this.speed * (dashing ? CONFIG.dashSpeed / this.speed : 1);
    this.distancePx += speed * dt;
    this.cameraX = this.distancePx;

    const m = this.distanceM;
    const stage = this.stageAt(m);
    if (stage !== this.stageIndex) {
      this.stageIndex = stage;
      this.stageBanner = 2.4;
      this.stageBannerText = CONFIG.stages[stage].name;
    }
    if (this.stageBanner > 0) this.stageBanner -= dt;

    while (this.distancePx + CONFIG.spawnAheadPx > this.nextSpawnX) this.spawnPattern();

    // Falling knives: telegraph, drop, stick, fade.
    for (const o of this.obstacles) {
      if (o.kind !== 'knife') continue;
      if (o.state === 'telegraph') {
        o.timer -= dt;
        if (o.timer <= 0) { o.state = 'falling'; o.vy = 0; }
      } else if (o.state === 'falling') {
        o.vy += 4200 * dt;
        o.y += o.vy * dt;
        if (o.y >= CONFIG.groundY - o.h + 26) {
          o.y = CONFIG.groundY - o.h + 26;
          o.state = 'stuck';
          o.stuck = 0.9;
        }
      } else if (o.state === 'stuck') {
        o.stuck -= dt;
        if (o.stuck <= 0) o.state = 'gone';
      }
    }

    // Cull what is far behind.
    const cut = this.cameraX - 400;
    this.obstacles = this.obstacles.filter((o) => o.x + o.w > cut && o.state !== 'gone');
    this.pickups = this.pickups.filter((p) => !p.taken && p.x > cut);

    // Leaves drifting through the air.
    this.leafTimer -= dt;
    if (this.leafTimer <= 0) {
      this.leafTimer = range(this.rng, 0.25, 0.7);
      this.particles.push({
        kind: 'leaf',
        x: this.cameraX + CONFIG.width + 20,
        y: range(this.rng, 40, 300),
        vx: -range(this.rng, 40, 110),
        vy: range(this.rng, 20, 60),
        rot: this.rng() * 6,
        vr: range(this.rng, -2, 2),
        color: pick(this.rng, ['#d97b2b', '#c94f2b', '#e8a13d', '#a63d2a']),
        life: range(this.rng, 4, 7),
      });
    }
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt + Math.sin(p.life * 5) * 12 * dt;
      p.rot += p.vr * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0 && p.x > this.cameraX - 60);

    if (m >= CONFIG.goalDistanceM) this.finished = true;
  }

  burstFeathers(screenX, screenY) {
    for (let i = 0; i < 14; i++) {
      this.particles.push({
        kind: 'feather',
        x: this.cameraX + screenX,
        y: screenY + range(this.rng, -30, 10),
        vx: range(this.rng, -160, 60),
        vy: range(this.rng, -140, -20),
        rot: this.rng() * 6,
        vr: range(this.rng, -6, 6),
        color: pick(this.rng, ['#8a5a2b', '#c98a4b', '#ffffff']),
        life: range(this.rng, 0.8, 1.4),
      });
    }
  }

  boxOf(o) {
    // Forgiving collision boxes.
    if (o.kind === 'fence') return { x: o.x + 4, y: o.y + 8, w: o.w - 8, h: o.h - 8 };
    if (o.kind === 'hay') return { x: o.x + 6, y: o.y + 10, w: o.w - 12, h: o.h - 10 };
    if (o.kind === 'oven') return { x: o.x + 8, y: o.y + 6, w: o.w - 16, h: o.h - 6 };
    if (o.kind === 'knife') {
      if (o.state === 'telegraph' || o.state === 'gone') return null;
      return { x: o.x + 4, y: o.y + 10, w: o.w - 8, h: o.h - 14 };
    }
    return null;
  }

  screenX(worldX) {
    return worldX - this.cameraX;
  }
}
