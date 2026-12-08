// Nova Drift Pinball — the game itself: screens, the fixed-step physics, scoring
// and the table features. The renderer only paints this state; it never moves it.

import {
  BALL_R, BALLS_PER_GAME, DRAIN_Y, FLIPPER_LEN, FLIPPER_REST, FLIPPER_UP,
  FLIPPER_SPEED, GRAVITY, MAX_SPEED, SCORE, STEP, TABLE_H, TABLE_W, LEFT_PIVOT,
  RIGHT_PIVOT, BEST_KEY,
} from './config.js';
import { buildTable, targetBox } from './table.js';
import { collideCircle, collideSegment, insideCircle } from './physics.js';

const LEFT_REST = FLIPPER_REST;
const LEFT_UP = FLIPPER_UP;
const RIGHT_REST = Math.PI - FLIPPER_REST;
const RIGHT_UP = Math.PI - FLIPPER_UP;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createGame(random, audio) {
  const table = buildTable();
  const state = {
    screen: SCREEN_TITLE,
    table,
    ball: { x: 560, y: 834, vx: 0, vy: 0, r: BALL_R, trail: [] },
    ballReady: true, // sitting on the plunger, waiting to launch
    ballsLeft: BALLS_PER_GAME,
    score: 0,
    best: 0,
    multiplier: 1,
    bonus: 0,
    popups: [],
    message: '',
    messageTimer: 0,
    skillArmed: false,
    skillTimer: 0,
    nudgeCooldown: 0,
    attractTimer: 0,
    stuckTimer: 0,
    flippers: {
      left: { angle: LEFT_REST, omega: 0, held: false },
      right: { angle: RIGHT_REST, omega: 0, held: false },
    },
  };

  try {
    state.best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    state.best = 0;
  }

  function saveBest() {
    try {
      window.localStorage.setItem(BEST_KEY, String(state.best));
    } catch {
      // Storage can be off: the best score then lasts this visit only.
    }
  }

  function showMessage(text, seconds) {
    state.message = text;
    state.messageTimer = seconds || 1.6;
  }

  function addScore(points, x, y, label) {
    // The attract ball on the title screen lights the table but never scores.
    if (state.screen !== SCREEN_PLAY) return;
    const value = points * state.multiplier;
    state.score += value;
    state.popups.push({ x, y, text: `+${value.toLocaleString('en-US')}`, label: label || '', life: 1 });
    if (state.popups.length > 24) state.popups.shift();
  }

  function addFlat(points, x, y, label) {
    if (state.screen !== SCREEN_PLAY) return;
    state.score += points;
    state.popups.push({ x, y, text: `+${points.toLocaleString('en-US')}`, label: label || '', life: 1 });
    if (state.popups.length > 24) state.popups.shift();
  }

  function resetBallToPlunger() {
    state.ball.x = 560;
    state.ball.y = 834;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.trail.length = 0;
    state.ballReady = true;
    table.plunger.charge = 0;
    table.plunger.charging = false;
  }

  function startGame() {
    state.score = 0;
    state.multiplier = 1;
    state.bonus = 0;
    state.ballsLeft = BALLS_PER_GAME;
    state.popups.length = 0;
    for (const roll of table.rollovers) roll.lit = false;
    for (const lane of table.lanes) lane.lit = false;
    for (const target of table.targets) target.down = false;
    state.screen = SCREEN_PLAY;
    resetBallToPlunger();
    showMessage('BALL 1 — GOOD LUCK', 1.6);
  }

  function endGame() {
    state.screen = SCREEN_OVER;
    if (state.score > state.best) {
      state.best = state.score;
      saveBest();
      showMessage('NEW BEST!', 3);
    }
    audio.gameOver();
  }

  function loseBall() {
    // Bonus for what is lit when the ball drains, times the multiplier.
    const litRoll = table.rollovers.filter((r) => r.lit).length;
    const litLanes = table.lanes.filter((l) => l.lit).length;
    const bonus = (litRoll * 250 + litLanes * 100) * state.multiplier;
    if (bonus > 0) {
      state.score += bonus;
      state.bonus += bonus;
    }
    audio.drain();
    state.ballsLeft -= 1;
    for (const roll of table.rollovers) roll.lit = false;
    for (const lane of table.lanes) lane.lit = false;
    if (state.ballsLeft <= 0) {
      endGame();
    } else {
      resetBallToPlunger();
      showMessage(`BALL ${BALLS_PER_GAME - state.ballsLeft + 1}${bonus > 0 ? ` — BONUS +${bonus.toLocaleString('en-US')}` : ''}`, 1.8);
    }
  }

  function launchBall() {
    const charge = table.plunger.charge;
    if (charge < 0.05) return;
    state.ball.vy = -(900 + 800 * charge);
    state.ball.vx = 0;
    state.ballReady = false;
    state.skillArmed = true;
    state.skillTimer = 4;
    table.plunger.charge = 0;
    table.plunger.charging = false;
    audio.launch();
  }

  function checkNova() {
    if (state.screen !== SCREEN_PLAY) return;
    if (!table.rollovers.every((r) => r.lit)) return;
    for (const roll of table.rollovers) roll.lit = false;
    state.multiplier = Math.min(5, state.multiplier + 1);
    addFlat(SCORE.novaBonus, 300, 200, 'NOVA!');
    showMessage(`NOVA COMPLETE — MULTIPLIER x${state.multiplier}`, 2);
    audio.nova();
  }

  function checkTargets() {
    if (state.screen !== SCREEN_PLAY) return;
    if (!table.targets.every((t) => t.down)) return;
    for (const target of table.targets) target.down = false;
    addFlat(SCORE.targetBank, 160, 440, 'BANK!');
    showMessage('TARGET BANK CLEAR — +1,500', 1.8);
  }

  // ---- flipper physics: a rotating segment with a moving contact point ----
  function collideFlipper(ball, pivot, angle, omega) {
    const dx = Math.cos(angle);
    const dy = Math.sin(angle);
    const tipX = pivot.x + dx * FLIPPER_LEN;
    const tipY = pivot.y + dy * FLIPPER_LEN;
    // Closest point on the flipper to the ball.
    const px = ball.x - pivot.x;
    const py = ball.y - pivot.y;
    let t = px * dx + py * dy;
    t = Math.max(0, Math.min(FLIPPER_LEN, t));
    const cx = pivot.x + dx * t;
    const cy = pivot.y + dy * t;
    let nx = ball.x - cx;
    let ny = ball.y - cy;
    const dist = Math.hypot(nx, ny);
    if (dist >= ball.r || dist === 0) return;
    nx /= dist;
    ny /= dist;
    ball.x += nx * (ball.r - dist);
    ball.y += ny * (ball.r - dist);
    // The contact point itself moves as the flipper swings.
    const cvx = omega * t * -dy;
    const cvy = omega * t * dx;
    const vn = (ball.vx - cvx) * nx + (ball.vy - cvy) * ny;
    if (vn < 0) {
      ball.vx -= 1.4 * vn * nx;
      ball.vy -= 1.4 * vn * ny;
    }
  }

  function updateFlippers(dt, leftHeld, rightHeld) {
    const fl = state.flippers.left;
    const fr = state.flippers.right;
    const stepFlipper = (f, target) => {
      const before = f.angle;
      const diff = target - f.angle;
      const move = Math.max(-FLIPPER_SPEED * dt, Math.min(FLIPPER_SPEED * dt, diff));
      f.angle += move;
      f.omega = (f.angle - before) / dt;
    };
    stepFlipper(fl, leftHeld ? LEFT_UP : LEFT_REST);
    stepFlipper(fr, rightHeld ? RIGHT_UP : RIGHT_REST);
  }

  function stepBall(dt) {
    const ball = state.ball;
    ball.vy += GRAVITY * dt;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.vx > MAX_SPEED) ball.vx = MAX_SPEED;
    if (ball.vx < -MAX_SPEED) ball.vx = -MAX_SPEED;
    if (ball.vy > MAX_SPEED) ball.vy = MAX_SPEED;
    if (ball.vy < -MAX_SPEED) ball.vy = -MAX_SPEED;
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 12) ball.trail.shift();
  }

  function stepFeatures(dt) {
    const ball = state.ball;

    for (const wall of table.walls) collideSegment(ball, wall.x1, wall.y1, wall.x2, wall.y2, wall.rest);
    // One-way flap: only a ball falling down is kept out of the plunger lane.
    for (const flap of table.oneWays) {
      if (ball.vy > 0) collideSegment(ball, flap.x1, flap.y1, flap.x2, flap.y2, flap.rest);
    }

    // Drop targets: only the ones still standing are solid.
    for (const target of table.targets) {
      if (target.down) continue;
      let hit = 0;
      for (const seg of targetBox(target.x, target.y, target.w, target.h)) {
        hit = Math.max(hit, collideSegment(ball, seg.x1, seg.y1, seg.x2, seg.y2, seg.rest));
      }
      if (hit > 60) {
        target.down = true;
        target.flash = 0.5;
        addScore(SCORE.target, target.x + 10, target.y, 'TARGET');
        audio.target();
        checkTargets();
      }
      if (target.flash > 0) target.flash -= dt;
    }

    for (const bumper of table.bumpers) {
      const impact = collideCircle(ball, bumper.x, bumper.y, bumper.r, 1.15);
      if (impact > 60) {
        bumper.flash = 0.25;
        bumper.hits += 1;
        addScore(SCORE.bumper, bumper.x, bumper.y - 40, 'BUMPER');
        audio.bumper();
      }
      if (bumper.flash > 0) bumper.flash -= dt;
    }

    // Slingshots: the two upper edges kick the ball away.
    for (const sling of table.slings) {
      if (sling.cooldown > 0) sling.cooldown -= dt;
      if (sling.flash > 0) sling.flash -= dt;
      const pts = sling.points;
      let hit = 0;
      hit = Math.max(hit, collideSegment(ball, pts[0].x, pts[0].y, pts[1].x, pts[1].y, 0.6));
      hit = Math.max(hit, collideSegment(ball, pts[0].x, pts[0].y, pts[2].x, pts[2].y, 0.6));
      if (hit > 40 && sling.cooldown <= 0) {
        sling.cooldown = 0.15;
        sling.flash = 0.25;
        ball.vx += sling.kick.x;
        ball.vy += sling.kick.y;
        addScore(SCORE.sling, (pts[0].x + pts[1].x) / 2, pts[0].y - 10, 'SLING');
        audio.sling();
      }
    }

    // NOVA rollovers.
    for (const roll of table.rollovers) {
      if (!roll.lit && insideCircle(ball, roll.x, roll.y, roll.r + 6)) {
        roll.lit = true;
        addScore(SCORE.rollover, roll.x, roll.y - 24, roll.letter);
        audio.rollover();
        if (state.skillArmed && state.screen === SCREEN_PLAY) {
          state.skillArmed = false;
          addFlat(SCORE.skillShot, 300, 300, 'SKILL SHOT!');
          showMessage('SKILL SHOT! +2,500', 1.8);
          audio.skill();
        }
        checkNova();
      }
    }

    // Lane rollovers above the flippers.
    for (const lane of table.lanes) {
      if (lane.flash > 0) lane.flash -= dt;
      if (!lane.lit && insideCircle(ball, lane.x, lane.y, lane.r + 4)) {
        lane.lit = true;
        lane.flash = 0.5;
        addScore(SCORE.lane, lane.x, lane.y - 24, lane.name);
        audio.rollover();
      }
    }

    // Spinner: the ball whips the bar around.
    const sp = table.spinner;
    if (sp.cooldown > 0) sp.cooldown -= dt;
    if (Math.abs(ball.x - sp.x) < 14 && ball.y > sp.y - sp.half && ball.y < sp.y + sp.half && Math.abs(ball.vx) > 60 && sp.cooldown <= 0) {
      sp.cooldown = 0.2;
      sp.spin = Math.max(-14, Math.min(14, ball.vx * 0.012));
      addScore(SCORE.spinner, sp.x, sp.y - 50, 'SPIN');
      audio.spinner();
    }
    sp.angle += sp.spin * dt;
    sp.spin *= 0.985;

    // Ramp gate: a fast ball through the gate rides the ramp.
    const gate = table.rampGate;
    if (gate.cooldown > 0) gate.cooldown -= dt;
    if (gate.flash > 0) gate.flash -= dt;
    if (gate.cooldown <= 0 && insideCircle(ball, gate.x, gate.y, gate.r)) {
      const speed = Math.hypot(ball.vx, ball.vy);
      if (speed > 240) {
        gate.cooldown = 1.5;
        gate.flash = 0.6;
        addScore(SCORE.ramp, gate.x, gate.y - 30, 'RAMP!');
        showMessage('RAMP RIDE! +1,000', 1.4);
        audio.ramp();
      }
    }

    // Flippers.
    collideFlipper(ball, LEFT_PIVOT, state.flippers.left.angle, state.flippers.left.omega);
    collideFlipper(ball, RIGHT_PIVOT, state.flippers.right.angle, state.flippers.right.omega);

    if (state.skillTimer > 0) {
      state.skillTimer -= dt;
      if (state.skillTimer <= 0) state.skillArmed = false;
    }
    if (state.nudgeCooldown > 0) state.nudgeCooldown -= dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;
    for (let i = state.popups.length - 1; i >= 0; i -= 1) {
      state.popups[i].life -= dt * 0.8;
      state.popups[i].y -= 34 * dt;
      if (state.popups[i].life <= 0) state.popups.splice(i, 1);
    }

    // Stuck-ball safeguard: a ball that sits nearly still above the flippers
    // for two seconds is wedged on the table, so shake it loose.
    const speed = Math.hypot(ball.vx, ball.vy);
    if (!state.ballReady && ball.y < 800 && speed < 15) {
      state.stuckTimer += dt;
      if (state.stuckTimer > 2) {
        state.stuckTimer = 0;
        ball.vx += (Math.random() < 0.5 ? -1 : 1) * 220;
        ball.vy -= 260;
      }
    } else {
      state.stuckTimer = 0;
    }
  }

  // The autopilot that plays the table for the title screen and the screenshots:
  // flip when the ball drops toward a flipper on that side, launch when ready.
  function autopilot(reactionY) {
    const ball = state.ball;
    let left = false;
    let right = false;
    if (!state.ballReady && ball.vy > 60 && ball.y > reactionY) {
      if (ball.x < 300) left = true;
      else right = true;
    }
    return { left, right };
  }

  function step(dt, input) {
    const playing = state.screen === SCREEN_PLAY;
    const attract = state.screen === SCREEN_TITLE;

    if (state.screen === SCREEN_PAUSED) return;

    let leftHeld = false;
    let rightHeld = false;

    if (playing) {
      leftHeld = input.leftHeld;
      rightHeld = input.rightHeld;
      if (state.ballReady) {
        if (input.launchHeld) {
          table.plunger.charging = true;
          table.plunger.charge = Math.min(1, table.plunger.charge + dt / 1.1);
        } else if (table.plunger.charging) {
          launchBall();
        }
      }
    } else if (attract) {
      const auto = autopilot(700);
      leftHeld = auto.left;
      rightHeld = auto.right;
      if (state.ballReady) {
        state.attractTimer += dt;
        if (state.attractTimer > 1.2) {
          state.attractTimer = 0;
          table.plunger.charge = 0.7;
          launchBall();
        }
      }
    }

    updateFlippers(dt, leftHeld, rightHeld);

    if (state.ballReady) {
      // The ball sits on the plunger spring until launched.
      state.ball.x = 560;
      state.ball.y = 834;
      state.ball.vx = 0;
      state.ball.vy = 0;
      return;
    }

    // Substep fast balls so one step never moves the ball further than half
    // its radius: a thin wall (the plunger-lane divider) is otherwise jumped
    // clean through in a single step, and the ball lands in the lane.
    const speed = Math.hypot(state.ball.vx, state.ball.vy);
    const substeps = Math.max(1, Math.ceil((speed * dt) / 5));
    const subDt = dt / substeps;
    for (let i = 0; i < substeps; i += 1) {
      stepBall(subDt);
      stepFeatures(subDt);
      if (handleBallExit()) break;
    }
  }

  // What happens when the ball leaves the play area: a weak launch settles
  // back on the plunger, a drain loses the ball, anything else is reset.
  // Returns true when the ball was reset and no further substep should run.
  function handleBallExit() {
    // A weak launch falls back down the lane and settles on the spring: let the
    // player charge the plunger and try again instead of stranding the ball.
    if (state.ball.x > 540 && state.ball.y > 820 && Math.abs(state.ball.vy) < 30 && Math.abs(state.ball.vx) < 30) {
      resetBallToPlunger();
      return true;
    }

    // The drain: below the flippers, anywhere but the plunger lane.
    if (state.ball.y > DRAIN_Y && state.ball.x < 540) {
      if (state.screen === SCREEN_PLAY) loseBall();
      else resetBallToPlunger();
      return true;
    }
    // Safety net: a ball that somehow leaves the table comes back to the plunger.
    if (state.ball.y > TABLE_H + 40 || state.ball.x < -40 || state.ball.x > TABLE_W + 40) {
      resetBallToPlunger();
      return true;
    }
    return false;
  }

  function nudge() {
    if (state.screen !== SCREEN_PLAY || state.nudgeCooldown > 0 || state.ballReady) return;
    state.nudgeCooldown = 1;
    state.ball.vx += (Math.random() - 0.5) * 260;
    state.ball.vy -= 60;
  }

  return {
    state,
    startGame,
    endGame,
    launchBall,
    nudge,
    step,
    autopilot,
    get screen() {
      return state.screen;
    },
    setScreen(value) {
      state.screen = value;
    },
  };
}
