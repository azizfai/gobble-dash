// All drawing: sky, parallax scenery per stage, ground, obstacles,
// pickups, particles, the HUD and the title / end screens.
// Nothing here loads a file — every sprite is drawn in code.
import { CONFIG, PALETTE } from './config.js';
import { clamp } from './random.js';

export class Renderer {
  constructor(ctx) {
    this.ctx = ctx;
  }

  // ---------- Backdrop ----------
  drawSky(stageIndex, time) {
    const { ctx } = this;
    const g = ctx.createLinearGradient(0, 0, 0, CONFIG.height);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    // Sun.
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(1080, 110, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 243, 196, 0.35)';
    ctx.beginPath();
    ctx.arc(1080, 110, 78, 0, Math.PI * 2);
    ctx.fill();

    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 248, 235, 0.85)';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 430 - time * 12) % 1500 + 1500) % 1500 - 120;
      const cy = 70 + i * 46;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 70, 20, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 44, cy + 6, 52, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawFarHills(cameraX, stageIndex) {
    const { ctx } = this;
    // Rolling hills, two parallax layers.
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 470);
    for (let x = 0; x <= CONFIG.width; x += 20) {
      const wx = x + cameraX * 0.25;
      ctx.lineTo(x, 440 + Math.sin(wx * 0.006) * 34);
    }
    ctx.lineTo(CONFIG.width, CONFIG.height);
    ctx.lineTo(0, CONFIG.height);
    ctx.closePath();
    ctx.fill();

    if (stageIndex === 2) {
      // Kitchen: the hills become a warm wall with a window instead.
      ctx.fillStyle = PALETTE.kitchenWall;
      ctx.fillRect(0, 0, CONFIG.width, 470);
      ctx.fillStyle = '#f7e8c8';
      ctx.fillRect(90, 92, 260, 220);
      ctx.fillStyle = '#ffd9a0';
      ctx.fillRect(100, 102, 240, 200);
      ctx.strokeStyle = '#a86f3c';
      ctx.lineWidth = 8;
      ctx.strokeRect(90, 92, 260, 220);
      ctx.beginPath();
      ctx.moveTo(220, 102);
      ctx.lineTo(220, 302);
      ctx.moveTo(100, 202);
      ctx.lineTo(340, 202);
      ctx.stroke();
      // Hanging pots (below the HUD bar).
      for (let i = 0; i < 4; i++) {
        const px = 560 + i * 130;
        ctx.strokeStyle = '#7a4a22';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(px, 76);
        ctx.lineTo(px, 118);
        ctx.stroke();
        ctx.fillStyle = '#3d3d40';
        ctx.beginPath();
        ctx.arc(px, 150, 34, 0, Math.PI);
        ctx.fill();
        ctx.fillRect(px - 34, 146, 68, 8);
      }
      // Tile band.
      ctx.fillStyle = PALETTE.kitchenTile;
      ctx.fillRect(0, 430, CONFIG.width, 40);
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      for (let x = 0; x < CONFIG.width; x += 64) ctx.fillRect(x, 430, 3, 40);
      return;
    }

    // Farmyard / barn: barn silhouette and trees on the far layer.
    const barnX = 1180 - ((cameraX * 0.25) % 1600);
    this.drawBarn(barnX, 300, 0.8, true);
    for (let i = 0; i < 5; i++) {
      const tx = ((i * 320 + 200 - cameraX * 0.3) % 1500 + 1500) % 1500 - 80;
      this.drawTree(tx, 430 + (i % 2) * 18, 0.7);
    }
  }

  drawBarn(x, baseY, scale, silhouette) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(scale, scale);
    ctx.fillStyle = silhouette ? 'rgba(126, 44, 30, 0.55)' : PALETTE.barnRed;
    ctx.fillRect(-90, -120, 180, 120);
    ctx.beginPath();
    ctx.moveTo(-100, -118);
    ctx.lineTo(0, -180);
    ctx.lineTo(100, -118);
    ctx.closePath();
    ctx.fillStyle = silhouette ? 'rgba(90, 30, 20, 0.6)' : PALETTE.barnDark;
    ctx.fill();
    ctx.fillStyle = silhouette ? 'rgba(255, 220, 150, 0.5)' : '#ffe08a';
    ctx.fillRect(-18, -60, 36, 60);
    ctx.restore();
  }

  drawTree(x, baseY, scale) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#6b4420';
    ctx.fillRect(-6, -70, 12, 70);
    ctx.fillStyle = '#c94f2b';
    ctx.beginPath();
    ctx.arc(0, -88, 34, 0, Math.PI * 2);
    ctx.arc(-26, -66, 22, 0, Math.PI * 2);
    ctx.arc(26, -66, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d97b2b';
    ctx.beginPath();
    ctx.arc(-12, -96, 16, 0, Math.PI * 2);
    ctx.arc(14, -80, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawGround(cameraX, stageIndex, time) {
    const { ctx } = this;
    ctx.fillStyle = stageIndex === 2 ? '#b98a5e' : PALETTE.ground;
    ctx.fillRect(0, CONFIG.groundY, CONFIG.width, CONFIG.height - CONFIG.groundY);
    ctx.fillStyle = stageIndex === 2 ? '#d9b98a' : PALETTE.groundTop;
    ctx.fillRect(0, CONFIG.groundY, CONFIG.width, 10);
    // Scuff marks scrolling past.
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    for (let i = 0; i < 24; i++) {
      const wx = i * 173 + 40;
      const sx = ((wx - cameraX) % 1400 + 1400) % 1400 - 60;
      ctx.fillRect(sx, CONFIG.groundY + 26 + (i % 4) * 22, 46, 5);
    }
    if (stageIndex === 2) {
      // Kitchen floor checker.
      ctx.fillStyle = 'rgba(90, 50, 20, 0.18)';
      for (let x = 0; x < CONFIG.width; x += 80) {
        ctx.fillRect(x, CONFIG.groundY + 40, 40, 40);
        ctx.fillRect(x + 40, CONFIG.groundY + 80, 40, 40);
      }
    }
  }

  drawMidScenery(cameraX, stageIndex) {
    const { ctx } = this;
    if (stageIndex === 2) return; // kitchen has its wall instead
    // Fence posts and pumpkins drifting by at mid parallax.
    for (let i = 0; i < 10; i++) {
      const wx = i * 260 + 80;
      const sx = ((wx - cameraX * 0.6) % 1600 + 1600) % 1600 - 160;
      ctx.fillStyle = PALETTE.fence;
      ctx.fillRect(sx, CONFIG.groundY - 52, 8, 52);
      ctx.fillRect(sx + 60, CONFIG.groundY - 52, 8, 52);
      ctx.fillRect(sx - 6, CONFIG.groundY - 46, 80, 6);
      ctx.fillRect(sx - 6, CONFIG.groundY - 28, 80, 6);
    }
    for (let i = 0; i < 6; i++) {
      const wx = i * 430 + 300;
      const sx = ((wx - cameraX * 0.6) % 1700 + 1700) % 1700 - 200;
      this.drawPumpkin(sx, CONFIG.groundY, 1);
    }
  }

  drawPumpkin(x, baseY, scale) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, baseY);
    ctx.scale(scale, scale);
    ctx.fillStyle = '#d97b2b';
    ctx.beginPath();
    ctx.ellipse(0, -16, 26, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#a63d2a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, -16, 14, 18, 0, -1.2, 1.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, -16, 14, 18, 0, Math.PI - 1.2, Math.PI + 1.2);
    ctx.stroke();
    ctx.fillStyle = '#4a7a3d';
    ctx.fillRect(-2, -38, 5, 10);
    ctx.restore();
  }

  // ---------- Obstacles & pickups ----------
  drawObstacle(o, cameraX, time) {
    const sx = o.x - cameraX;
    if (sx < -160 || sx > CONFIG.width + 160) return;
    const { ctx } = this;
    if (o.kind === 'fence') {
      ctx.fillStyle = PALETTE.fence;
      ctx.fillRect(sx, o.y, 6, o.h);
      ctx.fillRect(sx + o.w - 6, o.y, 6, o.h);
      ctx.fillRect(sx - 4, o.y + 10, o.w + 8, 7);
      ctx.fillRect(sx - 4, o.y + 34, o.w + 8, 7);
      ctx.beginPath();
      ctx.moveTo(sx + 3, o.y);
      ctx.lineTo(sx + 3, o.y - 8);
      ctx.moveTo(sx + o.w - 3, o.y);
      ctx.lineTo(sx + o.w - 3, o.y - 8);
      ctx.stroke();
    } else if (o.kind === 'hay') {
      ctx.fillStyle = '#d9a441';
      ctx.beginPath();
      ctx.ellipse(sx + o.w / 2, o.y + o.h, o.w / 2 + 4, o.h, 0, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a67c2e';
      ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.arc(sx + o.w / 2, o.y + o.h, (o.h * (3 + i)) / 5, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
    } else if (o.kind === 'oven') {
      const flicker = 0.75 + Math.sin(time * 9 + o.glow) * 0.25;
      ctx.fillStyle = 'rgba(255, 122, 26, 0.25)';
      ctx.beginPath();
      ctx.ellipse(sx + o.w / 2, o.y + o.h / 2, o.w * 0.85, o.h * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.ovenBody;
      ctx.beginPath();
      ctx.roundRect(sx, o.y, o.w, o.h, 8);
      ctx.fill();
      ctx.fillStyle = `rgba(255, ${Math.floor(110 + 60 * flicker)}, 26, ${0.85 * flicker})`;
      ctx.beginPath();
      ctx.roundRect(sx + 14, o.y + 34, o.w - 28, 52, 6);
      ctx.fill();
      ctx.fillStyle = '#2b2b2e';
      ctx.fillRect(sx + 14, o.y + 34, o.w - 28, 8);
      // Flame licks.
      ctx.fillStyle = '#ffd23d';
      for (let i = 0; i < 3; i++) {
        const fx = sx + 24 + i * 24;
        const fh = 14 + Math.sin(time * 12 + i * 2) * 5;
        ctx.beginPath();
        ctx.moveTo(fx - 7, o.y + 82);
        ctx.quadraticCurveTo(fx, o.y + 82 - fh - 8, fx + 7, o.y + 82);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#8a8f98';
      ctx.fillRect(sx + o.w / 2 - 16, o.y + 8, 32, 6);
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.arc(sx + o.w - 14, o.y + 12, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (o.kind === 'knife') {
      if (o.state === 'telegraph') {
        // Warning shadow + glint where it will land.
        ctx.fillStyle = 'rgba(0,0,0,0.3)';
        ctx.beginPath();
        ctx.ellipse(sx + o.w / 2, CONFIG.groundY + 4, 26, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', sx + o.w / 2, CONFIG.groundY - 130 + Math.sin(time * 10) * 6);
        return;
      }
      if (o.state === 'gone') return;
      const wobble = o.state === 'stuck' ? Math.sin(time * 40) * 2 : 0;
      ctx.save();
      ctx.translate(sx + o.w / 2 + wobble, o.y + o.h / 2);
      ctx.rotate(o.state === 'stuck' ? 0.12 : 0);
      // Blade.
      ctx.fillStyle = PALETTE.knifeBlade;
      ctx.beginPath();
      ctx.moveTo(-7, -58);
      ctx.lineTo(7, -58);
      ctx.lineTo(7, 30);
      ctx.lineTo(0, 52);
      ctx.lineTo(-7, 30);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#9aa4b0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -56);
      ctx.lineTo(0, 44);
      ctx.stroke();
      // Handle.
      ctx.fillStyle = PALETTE.knifeHandle;
      ctx.beginPath();
      ctx.roundRect(-8, -78, 16, 24, 5);
      ctx.fill();
      ctx.restore();
    }
  }

  drawPickup(p, cameraX, time) {
    const sx = p.x - cameraX;
    if (sx < -40 || sx > CONFIG.width + 40) return;
    const { ctx } = this;
    const bobY = Math.sin(time * 4 + p.bob) * 5;
    if (p.kind === 'corn') {
      ctx.save();
      ctx.translate(sx, p.y + bobY);
      ctx.fillStyle = PALETTE.corn;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c9a227';
      ctx.lineWidth = 1.5;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 5, -12);
        ctx.lineTo(i * 5, 12);
        ctx.stroke();
      }
      ctx.fillStyle = '#4a7a3d';
      ctx.fillRect(-2, 12, 4, 8);
      ctx.restore();
    } else if (p.kind === 'feather') {
      ctx.save();
      ctx.translate(sx, p.y + bobY);
      ctx.rotate(Math.sin(time * 3 + p.bob) * 0.3);
      ctx.fillStyle = '#ffd23d';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c9a227';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(0, 22);
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'chili') {
      ctx.save();
      ctx.translate(sx, p.y + bobY);
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.quadraticCurveTo(16, 0, 4, 16);
      ctx.quadraticCurveTo(-8, 8, 0, -18);
      ctx.fill();
      ctx.fillStyle = '#4a7a3d';
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.quadraticCurveTo(4, -26, 10, -24);
      ctx.quadraticCurveTo(4, -20, 0, -16);
      ctx.fill();
      ctx.restore();
    }
  }

  drawParticles(particles, cameraX) {
    const { ctx } = this;
    for (const p of particles) {
      const sx = p.x - cameraX;
      if (sx < -40 || sx > CONFIG.width + 40) continue;
      ctx.save();
      ctx.translate(sx, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = clamp(p.life, 0, 1);
      ctx.fillStyle = p.color;
      if (p.kind === 'leaf') {
        ctx.beginPath();
        ctx.ellipse(0, 0, 8, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- HUD ----------
  drawHud(state) {
    const { ctx } = this;
    const { score, distanceM, lives, stage, dashCooldown, farmerGap, muted, paused } = state;
    ctx.save();
    // Top bar.
    ctx.fillStyle = PALETTE.hudBg;
    ctx.beginPath();
    ctx.roundRect(12, 12, CONFIG.width - 24, 64, 12);
    ctx.fill();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 26px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`SCORE ${Math.floor(score)}`, 30, 44);
    ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
    const dist = `${Math.floor(distanceM)} m`;
    ctx.fillText(dist, 250, 44);
    // Distance progress to the forest.
    const barX = 360;
    const barW = 300;
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.roundRect(barX, 32, barW, 16, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.beginPath();
    ctx.roundRect(barX, 32, barW * clamp(distanceM / CONFIG.goalDistanceM, 0, 1), 16, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.hudText;
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.fillText('FOREST', barX + barW + 10, 41);
    // Stage.
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(stage.name, 820, 36);
    ctx.font = '15px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffd9a0';
    ctx.fillText('escape the dinner table!', 820, 58);
    // Lives as hearts.
    ctx.textAlign = 'right';
    for (let i = 0; i < CONFIG.livesStart; i++) {
      const hx = 990 + i * 34;
      ctx.font = '26px "Trebuchet MS", sans-serif';
      ctx.fillStyle = i < lives ? '#ff5b6e' : 'rgba(255,255,255,0.25)';
      ctx.fillText('♥', hx, 44);
    }
    // Dash cooldown + mute.
    ctx.font = 'bold 16px "Trebuchet MS", sans-serif';
    ctx.fillStyle = dashCooldown > 0 ? 'rgba(255,255,255,0.45)' : PALETTE.good;
    ctx.fillText(dashCooldown > 0 ? `DASH ${dashCooldown.toFixed(1)}s` : 'DASH READY', 1180, 36);
    ctx.fillStyle = muted ? '#e63946' : 'rgba(255,255,255,0.7)';
    ctx.fillText(muted ? 'MUTED (M)' : 'SOUND (M)', 1180, 60);
    ctx.restore();

    // Farmer proximity meter, bottom-left: the closer he gets, the redder.
    const closeness = clamp(1 - farmerGap / 420, 0, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(43, 24, 8, 0.6)';
    ctx.beginPath();
    ctx.roundRect(12, CONFIG.height - 52, 260, 40, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd9a0';
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('FARMER', 24, CONFIG.height - 32);
    ctx.fillStyle = closeness > 0.7 ? PALETTE.danger : closeness > 0.4 ? '#ff9e2b' : PALETTE.good;
    ctx.beginPath();
    ctx.roundRect(100, CONFIG.height - 40, 150 * closeness, 16, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.strokeRect(100, CONFIG.height - 40, 150, 16);
    ctx.restore();

    if (paused) {
      ctx.save();
      ctx.fillStyle = 'rgba(20, 10, 4, 0.55)';
      ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
      ctx.fillStyle = '#fff3d6';
      ctx.font = 'bold 54px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('PAUSED', CONFIG.width / 2, CONFIG.height / 2 - 10);
      ctx.font = '22px "Trebuchet MS", sans-serif';
      ctx.fillText('Press P to keep running', CONFIG.width / 2, CONFIG.height / 2 + 34);
      ctx.restore();
    }
  }

  drawStageBanner(text, alpha) {
    if (alpha <= 0) return;
    const { ctx } = this;
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.textAlign = 'center';
    ctx.font = 'bold 56px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#5a2d0c';
    ctx.fillStyle = '#fff3d6';
    ctx.strokeText(text, CONFIG.width / 2, 190);
    ctx.fillText(text, CONFIG.width / 2, 190);
    ctx.restore();
  }

  drawCenterPanel(lines, accent) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(43, 24, 8, 0.78)';
    ctx.beginPath();
    ctx.roundRect(240, 120, 800, 480, 18);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.textAlign = 'center';
    let y = 190;
    for (const line of lines) {
      ctx.font = line.font;
      ctx.fillStyle = line.color;
      ctx.fillText(line.text, 640, y);
      y += line.gap;
    }
    ctx.restore();
  }
}
