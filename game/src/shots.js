// Screenshot scenes: deterministic, frozen frames of the real game.
// ?shot=start | play | kitchen | end — the game loads straight into that
// state with a seeded world, so a screenshot is a true render of the code.
import { CONFIG } from './config.js';

export function applyShot(game, name) {
  const { world, turkey, farmer } = game;
  if (name === 'start') {
    game.state = 'title';
    return;
  }
  if (name === 'play') {
    game.startRun(620);
    world.distancePx = 6200; // 620 m, into the barn stage
    world.cameraX = 6200;
    world.stageIndex = 1;
    world.obstacles = [];
    world.pickups = [];
    world.nextSpawnX = 6200 + 1500;
    // A fence to jump, a falling knife, corn arc, farmer closing in.
    world.addObstacle('fence', 6200 + 560);
    world.addObstacle('knife', 6200 + 980);
    world.obstacles[1].state = 'falling';
    world.obstacles[1].y = 120;
    world.obstacles[1].vy = 900;
    world.addCornArc(6200 + 700, 1);
    world.addPickup('feather', 6200 + 1150, CONFIG.groundY - 260);
    turkey.x = CONFIG.turkeyX;
    turkey.y = CONFIG.groundY - 150; // mid-jump over the fence
    turkey.vy = -260;
    turkey.onGround = false;
    turkey.jumps = 1;
    turkey.runPhase = 2.4;
    farmer.gap = 175;
    farmer.searchTimer = 0;
    game.pickupScore = 1180;
    game.lives = 3;
    game.frozen = true;
    return;
  }
  if (name === 'kitchen') {
    game.startRun(1180);
    world.distancePx = 11800;
    world.cameraX = 11800;
    world.stageIndex = 2;
    world.obstacles = [];
    world.pickups = [];
    world.nextSpawnX = 11800 + 1500;
    world.addObstacle('oven', 11800 + 620);
    world.addObstacle('knife', 11800 + 900);
    world.obstacles[1].state = 'telegraph';
    world.obstacles[1].timer = 0.5;
    world.addObstacle('fence', 11800 + 1250);
    world.addCornArc(11800 + 760, 2);
    world.addPickup('chili', 11800 + 1080, CONFIG.groundY - 40);
    turkey.x = CONFIG.turkeyX;
    turkey.y = CONFIG.groundY;
    turkey.onGround = true;
    turkey.runPhase = 1.2;
    farmer.gap = 108; // close — SPOTTED!
    farmer.shout = 1.1;
    game.pickupScore = 8450;
    game.lives = 2;
    game.frozen = true;
    return;
  }
  if (name === 'end') {
    game.startRun(1500);
    game.state = 'escaped';
    game.pickupScore = 15230;
    game.lives = 2;
    game.endStats = { score: 16730, distanceM: 1500, corn: 41, feathers: 3, timeSec: 96 };
    game.best = Math.max(game.best, 16730);
    game.frozen = true;
    return;
  }
  game.state = 'title';
}
