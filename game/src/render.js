// Nova Drift Pinball — everything the eye sees: the neon table, the ball, the
// side panels and the title / pause / game-over overlays. It only paints state;
// the game module owns every number it draws.

import { BALLS_PER_GAME, COLORS, FLIPPER_LEN, LEFT_PIVOT, RIGHT_PIVOT, TABLE_H, TABLE_W } from './config.js';
import { createRandom } from './random.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './game.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas, seed) {
  const ctx = canvas.getContext('2d');
  const random = createRandom(seed);
  const stars = [];
  for (let i = 0; i < 120; i += 1) {
    stars.push({ x: random(), y: random(), r: 0.5 + random() * 1.6, phase: random() * Math.PI * 2 });
  }
  let layout = { scale: 1, ox: 0, oy: 0, w: 0, h: 0 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const tableH = Math.min(h - 16, ((w - 40) * TABLE_H) / TABLE_W);
    const tableW = (tableH * TABLE_W) / TABLE_H;
    layout = {
      scale: tableH / TABLE_H,
      ox: (w - tableW) / 2,
      oy: (h - tableH) / 2,
      w,
      h,
    };
  }

  function toScreen(x, y) {
    return { x: layout.ox + x * layout.scale, y: layout.oy + y * layout.scale };
  }

  function drawBackground(now) {
    const { w, h } = layout;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, COLORS.bgTop);
    grad.addColorStop(1, COLORS.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    for (const star of stars) {
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(now / 900 + star.phase));
      ctx.globalAlpha = tw * 0.8;
      ctx.fillStyle = '#cfe9ff';
      ctx.beginPath();
      ctx.arc(star.x * w, star.y * h, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Soft nebula blobs for depth.
    const nebula = (x, y, r, color) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    nebula(w * 0.12, h * 0.2, 260, 'rgba(120,40,200,0.20)');
    nebula(w * 0.9, h * 0.75, 300, 'rgba(20,120,200,0.16)');
  }

  function drawPanels(game) {
    const { w, h, ox, scale } = layout;
    const tableRight = ox + TABLE_W * scale;
    const s = stateOf(game);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Left panel: score, best, balls, multiplier, NOVA letters.
    const lx = Math.max(18, ox - 330);
    const panelW = Math.max(0, ox - lx - 24);
    if (panelW > 150) {
      ctx.fillStyle = COLORS.text;
      ctx.font = `700 ${Math.round(15 * Math.min(1.2, scale))}px Arial, sans-serif`;
      ctx.fillText('SCORE', lx, 90);
      ctx.font = `800 ${Math.round(44 * Math.min(1.2, scale))}px "Arial Black", Arial, sans-serif`;
      ctx.fillStyle = '#ffffff';
      ctx.fillText(s.score.toLocaleString('en-US'), lx, 140);
      ctx.font = `700 ${Math.round(15 * Math.min(1.2, scale))}px Arial, sans-serif`;
      ctx.fillStyle = COLORS.dim;
      ctx.fillText(`BEST  ${s.best.toLocaleString('en-US')}`, lx, 172);
      ctx.fillStyle = COLORS.text;
      ctx.fillText('BALLS', lx, 220);
      for (let i = 0; i < BALLS_PER_GAME; i += 1) {
        ctx.beginPath();
        ctx.arc(lx + 14 + i * 34, 244, 11, 0, Math.PI * 2);
        ctx.fillStyle = i < s.ballsLeft ? COLORS.ballGlow : 'rgba(139,147,201,0.25)';
        ctx.fill();
      }
      ctx.fillStyle = COLORS.text;
      ctx.fillText('MULTIPLIER', lx, 300);
      ctx.font = `800 ${Math.round(34 * Math.min(1.2, scale))}px "Arial Black", Arial, sans-serif`;
      ctx.fillStyle = s.multiplier > 1 ? COLORS.amber : COLORS.dim;
      ctx.fillText(`x${s.multiplier}`, lx, 340);
      ctx.font = `700 ${Math.round(15 * Math.min(1.2, scale))}px Arial, sans-serif`;
      ctx.fillStyle = COLORS.text;
      ctx.fillText('NOVA LANES', lx, 396);
      const letters = ['N', 'O', 'V', 'A'];
      letters.forEach((letter, i) => {
        const lit = game.state.table.rollovers[i].lit;
        ctx.beginPath();
        ctx.arc(lx + 18 + i * 40, 424, 16, 0, Math.PI * 2);
        ctx.fillStyle = lit ? COLORS.magenta : 'rgba(139,147,201,0.18)';
        ctx.fill();
        ctx.fillStyle = lit ? '#ffffff' : COLORS.dim;
        ctx.font = `800 17px Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(letter, lx + 18 + i * 40, 430);
        ctx.textAlign = 'left';
      });
      if (s.bonus > 0) {
        ctx.fillStyle = COLORS.dim;
        ctx.font = `700 ${Math.round(15 * Math.min(1.2, scale))}px Arial, sans-serif`;
        ctx.fillText(`BONUS BANKED  ${s.bonus.toLocaleString('en-US')}`, lx, 480);
      }
    }

    // Right panel: how to play and the scoring legend.
    const rx = tableRight + 24;
    const rightW = w - rx - 18;
    if (rightW > 170) {
      ctx.fillStyle = COLORS.text;
      ctx.font = `700 ${Math.round(15 * Math.min(1.2, scale))}px Arial, sans-serif`;
      ctx.fillText('HOW TO PLAY', rx, 90);
      const lines = [
        'Z / ←  left flipper',
        ' / / →  right flipper',
        'Click L / R half to flip',
        'SPACE hold: charge plunger',
        'SPACE release: launch',
        'P pause   M mute   N nudge',
        '',
        'Light all 4 NOVA lanes:',
        '  +5,000 and multiplier up',
        'Ride the ramp: +1,000',
        'Clear the targets: +1,500',
        'Skill shot off the launch:',
        '  +2,500',
        '',
        'Bumper 100 · Sling 50',
        'Lane 250 · Spinner 100',
      ];
      ctx.fillStyle = COLORS.dim;
      ctx.font = `${Math.round(14 * Math.min(1.15, scale))}px Arial, sans-serif`;
      lines.forEach((line, i) => {
        ctx.fillText(line, rx, 118 + i * 24);
      });
      ctx.fillStyle = COLORS.dim;
      ctx.font = `${Math.round(13 * Math.min(1.15, scale))}px Arial, sans-serif`;
      ctx.fillText('NOVA DRIFT · an original', rx, h - 48);
      ctx.fillText('pinball table — no clones,', rx, h - 28);
      ctx.fillText('no network, just the table.', rx, h - 10);
    }
  }

  function stateOf(game) {
    return game.state;
  }

  function drawTable(game) {
    const s = stateOf(game);
    const t = s.table;
    ctx.save();
    ctx.translate(layout.ox, layout.oy);
    ctx.scale(layout.scale, layout.scale);

    // Table body: the arch, the walls and the floor.
    ctx.beginPath();
    ctx.moveTo(20, 230);
    for (let a = Math.PI; a <= 2 * Math.PI + 0.001; a += Math.PI / 30) {
      ctx.lineTo(300 + 280 * Math.cos(a), 230 + 210 * Math.sin(a));
    }
    ctx.lineTo(580, 845);
    ctx.lineTo(540, 890);
    ctx.lineTo(60, 890);
    ctx.lineTo(20, 845);
    ctx.closePath();
    ctx.fillStyle = COLORS.table;
    ctx.fill();
    ctx.save();
    ctx.shadowColor = COLORS.accent;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = COLORS.tableEdge;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    // The ramp: a raised glowing arc over the top of the table.
    ctx.save();
    ctx.globalAlpha = t.rampGate.flash > 0 ? 0.85 : 0.4;
    ctx.strokeStyle = t.rampGate.flash > 0 ? COLORS.amber : COLORS.accent;
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(300, 330, 208, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(300, 330, 208, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.fillStyle = t.rampGate.flash > 0 ? COLORS.amber : COLORS.accent;
    ctx.font = '800 15px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('R A M P', 300, 108);
    ctx.restore();

    // Walls.
    ctx.save();
    ctx.strokeStyle = COLORS.wall;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (const wall of t.walls) {
      ctx.beginPath();
      ctx.moveTo(wall.x1, wall.y1);
      ctx.lineTo(wall.x2, wall.y2);
      ctx.stroke();
    }
    ctx.restore();

    // Lane rollovers.
    for (const lane of t.lanes) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(lane.x, lane.y, lane.r, 0, Math.PI * 2);
      if (lane.lit || lane.flash > 0) {
        ctx.shadowColor = COLORS.green;
        ctx.shadowBlur = 14;
        ctx.fillStyle = COLORS.green;
      } else {
        ctx.fillStyle = 'rgba(61,255,142,0.18)';
      }
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = lane.lit ? '#062b16' : COLORS.dim;
      ctx.font = '800 9px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(lane.name, lane.x, lane.y + 3);
    }

    // NOVA rollovers.
    for (const roll of t.rollovers) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(roll.x, roll.y, roll.r, 0, Math.PI * 2);
      if (roll.lit) {
        ctx.shadowColor = COLORS.magenta;
        ctx.shadowBlur = 16;
        ctx.fillStyle = COLORS.magenta;
      } else {
        ctx.fillStyle = 'rgba(255,46,136,0.16)';
        ctx.strokeStyle = 'rgba(255,46,136,0.55)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = roll.lit ? '#ffffff' : '#ff7ab0';
      ctx.font = '800 15px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(roll.letter, roll.x, roll.y + 5);
    }

    // Pop bumpers.
    for (const bumper of t.bumpers) {
      ctx.save();
      const g = ctx.createRadialGradient(
        bumper.x - 8, bumper.y - 10, 4,
        bumper.x, bumper.y, bumper.r + 6,
      );
      if (bumper.flash > 0) {
        g.addColorStop(0, '#fff7cc');
        g.addColorStop(0.5, COLORS.bumperLit);
        g.addColorStop(1, '#ff9d00');
        ctx.shadowColor = COLORS.bumperLit;
      } else {
        g.addColorStop(0, '#ff7ab0');
        g.addColorStop(0.5, COLORS.bumper);
        g.addColorStop(1, '#8f0f4d');
        ctx.shadowColor = COLORS.bumper;
      }
      ctx.shadowBlur = 18;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(bumper.x - 9, bumper.y - 11, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bumper.x, bumper.y, bumper.r - 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Spinner.
    const sp = t.spinner;
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(sp.angle);
    ctx.strokeStyle = Math.abs(sp.spin) > 2 ? COLORS.amber : '#eaf6ff';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -sp.half);
    ctx.lineTo(0, sp.half);
    ctx.stroke();
    ctx.fillStyle = COLORS.amber;
    ctx.beginPath();
    ctx.arc(0, -sp.half, 5, 0, Math.PI * 2);
    ctx.arc(0, sp.half, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.fillStyle = COLORS.dim;
    ctx.font = '800 11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPIN', sp.x, sp.y + sp.half + 16);
    ctx.restore();

    // Drop targets.
    t.targets.forEach((target, i) => {
      ctx.save();
      if (target.down) {
        ctx.translate(0, 10);
        ctx.globalAlpha = 0.35;
      } else if (target.flash > 0) {
        ctx.shadowColor = COLORS.amber;
        ctx.shadowBlur = 14;
      }
      ctx.fillStyle = target.down ? '#3a3f6e' : '#ff9f1c';
      roundRect(ctx, target.x, target.y, target.w, target.h, 4);
      ctx.fill();
      ctx.fillStyle = target.down ? '#6a70a8' : '#3a1c00';
      ctx.font = '800 15px Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), target.x + target.w / 2, target.y + 28);
      ctx.restore();
    });

    // Slingshots.
    for (const sling of t.slings) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(sling.points[0].x, sling.points[0].y);
      ctx.lineTo(sling.points[1].x, sling.points[1].y);
      ctx.lineTo(sling.points[2].x, sling.points[2].y);
      ctx.closePath();
      if (sling.flash > 0) {
        ctx.shadowColor = COLORS.sling;
        ctx.shadowBlur = 16;
        ctx.fillStyle = COLORS.sling;
      } else {
        ctx.fillStyle = 'rgba(255,159,28,0.22)';
      }
      ctx.fill();
      ctx.strokeStyle = COLORS.sling;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Plunger: spring and charge meter.
    const pl = t.plunger;
    ctx.save();
    ctx.strokeStyle = '#8b93c9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    let sx = 560;
    let sy = 845;
    ctx.moveTo(sx, sy);
    for (let i = 0; i < 5; i += 1) {
      ctx.lineTo(sx - 8, sy - 4 - i * 3);
      ctx.lineTo(sx + 8, sy - 7 - i * 3);
    }
    ctx.stroke();
    ctx.restore();
    if (pl.charge > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(255,255,255,0.15)';
      roundRect(ctx, 586, 700, 10, 130, 5);
      ctx.fill();
      const ch = 130 * pl.charge;
      const g = ctx.createLinearGradient(0, 830, 0, 700);
      g.addColorStop(0, COLORS.green);
      g.addColorStop(0.6, COLORS.amber);
      g.addColorStop(1, '#ff4757');
      ctx.fillStyle = g;
      roundRect(ctx, 586, 830 - ch, 10, ch, 5);
      ctx.fill();
      ctx.restore();
    }
    ctx.save();
    ctx.fillStyle = COLORS.dim;
    ctx.font = '800 11px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LAUNCH', 560, 872);
    ctx.restore();

    // Flippers.
    drawFlipper(s.flippers.left, LEFT_PIVOT);
    drawFlipper(s.flippers.right, RIGHT_PIVOT);

    // Ball with its motion trail.
    const ball = s.ball;
    ctx.save();
    ball.trail.forEach((p, i) => {
      ctx.globalAlpha = (i / ball.trail.length) * 0.35;
      ctx.fillStyle = COLORS.ballGlow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, ball.r * (0.4 + 0.6 * (i / ball.trail.length)), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
    ctx.save();
    ctx.shadowColor = COLORS.ballGlow;
    ctx.shadowBlur = 16;
    const bg = ctx.createRadialGradient(ball.x - 3, ball.y - 4, 1, ball.x, ball.y, ball.r + 2);
    bg.addColorStop(0, '#ffffff');
    bg.addColorStop(0.7, '#bdf3ff');
    bg.addColorStop(1, '#19a7c9');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Floating score popups.
    ctx.save();
    ctx.textAlign = 'center';
    for (const popup of s.popups) {
      ctx.globalAlpha = Math.max(0, Math.min(1, popup.life));
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 17px Arial, sans-serif';
      ctx.fillText(popup.text, popup.x, popup.y);
      if (popup.label) {
        ctx.fillStyle = COLORS.amber;
        ctx.font = '800 11px Arial, sans-serif';
        ctx.fillText(popup.label, popup.x, popup.y - 16);
      }
    }
    ctx.restore();

    // Message banner, only while playing: the title and game-over overlays
    // carry their own text and the banner would print across them.
    if (s.screen === SCREEN_PLAY && s.messageTimer > 0 && s.message) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, s.messageTimer);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 22px "Arial Black", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.shadowColor = COLORS.accent;
      ctx.shadowBlur = 12;
      ctx.fillText(s.message, 300, 560);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawFlipper(f, pivot) {
    const tipX = pivot.x + Math.cos(f.angle) * FLIPPER_LEN;
    const tipY = pivot.y + Math.sin(f.angle) * FLIPPER_LEN;
    ctx.save();
    ctx.shadowColor = '#ffb400';
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#ffdf8a';
    ctx.fillStyle = '#ffc53d';
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pivot.x, pivot.y);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();
    ctx.restore();
    ctx.save();
    ctx.fillStyle = '#3a2a00';
    ctx.beginPath();
    ctx.arc(pivot.x, pivot.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawOverlay(game) {
    const s = stateOf(game);
    const { w, h } = layout;
    ctx.save();
    if (s.screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(3,3,12,0.55)';
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 64px "Arial Black", Arial, sans-serif';
      ctx.shadowColor = COLORS.accent;
      ctx.shadowBlur = 26;
      ctx.fillText('NOVA DRIFT', w / 2, h / 2 - 90);
      ctx.shadowColor = COLORS.magenta;
      ctx.font = '800 34px "Arial Black", Arial, sans-serif';
      ctx.fillText('P I N B A L L', w / 2, h / 2 - 40);
      ctx.shadowBlur = 0;
      ctx.fillStyle = COLORS.text;
      ctx.font = '20px Arial, sans-serif';
      ctx.fillText('Light the NOVA lanes · Ride the ramp · Clear the targets', w / 2, h / 2 + 6);
      ctx.fillStyle = COLORS.amber;
      ctx.font = '800 22px Arial, sans-serif';
      ctx.fillText('PRESS SPACE OR CLICK TO PLAY', w / 2, h / 2 + 56);
      ctx.fillStyle = COLORS.dim;
      ctx.font = '16px Arial, sans-serif';
      ctx.fillText('Z / ← and / / → flip  ·  hold SPACE to charge the plunger', w / 2, h / 2 + 92);
      if (s.best > 0) {
        ctx.fillStyle = COLORS.text;
        ctx.font = '800 18px Arial, sans-serif';
        ctx.fillText(`BEST  ${s.best.toLocaleString('en-US')}`, w / 2, h / 2 + 126);
      }
    } else if (s.screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(3,3,12,0.6)';
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 44px "Arial Black", Arial, sans-serif';
      ctx.fillText('PAUSED', w / 2, h / 2);
      ctx.fillStyle = COLORS.dim;
      ctx.font = '18px Arial, sans-serif';
      ctx.fillText('Press P to keep playing', w / 2, h / 2 + 36);
    } else if (s.screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(3,3,12,0.62)';
      ctx.fillRect(0, 0, w, h);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 52px "Arial Black", Arial, sans-serif';
      ctx.shadowColor = COLORS.magenta;
      ctx.shadowBlur = 22;
      ctx.fillText('GAME OVER', w / 2, h / 2 - 70);
      ctx.shadowBlur = 0;
      ctx.font = '800 30px Arial, sans-serif';
      ctx.fillStyle = COLORS.amber;
      ctx.fillText(`SCORE  ${s.score.toLocaleString('en-US')}`, w / 2, h / 2 - 10);
      ctx.fillStyle = COLORS.text;
      ctx.font = '20px Arial, sans-serif';
      ctx.fillText(`BEST  ${s.best.toLocaleString('en-US')}    ·    BONUS BANKED  ${s.bonus.toLocaleString('en-US')}`, w / 2, h / 2 + 30);
      ctx.fillStyle = COLORS.amber;
      ctx.font = '800 22px Arial, sans-serif';
      ctx.fillText('PRESS SPACE TO PLAY AGAIN', w / 2, h / 2 + 80);
    }
    ctx.restore();
  }

  function draw(game, now) {
    drawBackground(now);
    drawPanels(game);
    drawTable(game);
    drawOverlay(game);
  }

  resize();
  window.addEventListener('resize', resize);

  return { draw, resize, toScreen, get layout() { return layout; } };
}
