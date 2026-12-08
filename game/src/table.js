// The Nova Drift table: every wall, bumper, lane and target, in table units.
// Walls are segments the ball bounces off; sensors are circles the ball passes
// through for points. The arch over the top is an ellipse sampled into segments.

import { TABLE_W, TABLE_H, LEFT_PIVOT, RIGHT_PIVOT, LANE_DIVIDER_X, LANE_RIGHT_X, PLUNGER_REST_Y } from './config.js';

function ellipseArc(cx, cy, rx, ry, a0, a1, steps) {
  const points = [];
  for (let i = 0; i <= steps; i += 1) {
    const a = a0 + ((a1 - a0) * i) / steps;
    points.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) });
  }
  return points;
}

function segmentsFromPoints(points, rest) {
  const out = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    out.push({ x1: points[i].x, y1: points[i].y, x2: points[i + 1].x, y2: points[i + 1].y, rest });
  }
  return out;
}

// A box made of four wall segments, for one drop target.
export function targetBox(x, y, w, h) {
  return [
    { x1: x, y1: y, x2: x + w, y2: y, rest: 0.4 },
    { x1: x + w, y1: y, x2: x + w, y2: y + h, rest: 0.4 },
    { x1: x + w, y1: y + h, x2: x, y2: y + h, rest: 0.4 },
    { x1: x, y1: y + h, x2: x, y2: y, rest: 0.4 },
  ];
}

export function buildTable() {
  const walls = [];
  const WALL_REST = 0.35;

  // The rounded top: an ellipse from the left wall over to the plunger lane.
  const arch = ellipseArc(300, 230, 280, 210, Math.PI, 2 * Math.PI, 30);
  walls.push(...segmentsFromPoints(arch, WALL_REST));

  // Left outer wall: it curves all the way in to the left flipper pivot, so the
  // orbit ball coming around the top is delivered to the flipper, not the drain.
  // The outlane divider is a short rail ending above where the wall crosses its
  // line, so a ball can never wedge between the two.
  walls.push(
    { x1: 20, y1: 230, x2: 20, y2: 688, rest: WALL_REST },
    { x1: 20, y1: 688, x2: 70, y2: 760, rest: WALL_REST },
    { x1: 70, y1: 760, x2: 140, y2: 800, rest: WALL_REST },
    { x1: 140, y1: 800, x2: LEFT_PIVOT.x, y2: LEFT_PIVOT.y, rest: WALL_REST },
  );

  // Left outlane divider: the rail that makes the left outlane a drain.
  walls.push({ x1: 86, y1: 678, x2: 86, y2: 740, rest: WALL_REST });

  // Plunger lane: divider on the left, outer wall on the right, stop at the bottom.
  walls.push(
    { x1: LANE_DIVIDER_X, y1: 255, x2: LANE_DIVIDER_X, y2: 845, rest: WALL_REST },
    { x1: LANE_RIGHT_X, y1: 230, x2: LANE_RIGHT_X, y2: 845, rest: WALL_REST },
    { x1: LANE_DIVIDER_X, y1: 845, x2: LANE_RIGHT_X, y2: 845, rest: 0.3 },
  );

  // Right outlane divider and right inlane floor (mirror of the left side).
  // The divider sits close to the lane divider, so the outlane channel is too
  // narrow for the ball, and the floor runs from the lane divider to the right
  // flipper pivot, so right-side balls are delivered to the flipper.
  walls.push({ x1: 522, y1: 678, x2: 522, y2: 745, rest: WALL_REST });
  walls.push({ x1: LANE_DIVIDER_X, y1: 800, x2: RIGHT_PIVOT.x, y2: RIGHT_PIVOT.y, rest: WALL_REST });

  // One-way flap at the top of the plunger lane: a ball falling from the arch
  // is kept out of the lane, a ball launched up the lane passes straight through.
  const oneWays = [{ x1: LANE_DIVIDER_X, y1: 255, x2: 492, y2: 292, rest: 0.3 }];

  // Pop bumpers in a triangle under the arch.
  const bumpers = [
    { x: 200, y: 310, r: 30, flash: 0, hits: 0 },
    { x: 300, y: 255, r: 30, flash: 0, hits: 0 },
    { x: 400, y: 310, r: 30, flash: 0, hits: 0 },
  ];

  // NOVA rollover lanes across the top of the table.
  const rollovers = [
    { x: 170, y: 170, r: 15, letter: 'N', lit: false },
    { x: 250, y: 140, r: 15, letter: 'O', lit: false },
    { x: 350, y: 140, r: 15, letter: 'V', lit: false },
    { x: 430, y: 170, r: 15, letter: 'A', lit: false },
  ];

  // Slingshots above the flippers: triangles that kick the ball away.
  const slings = [
    {
      side: 'left',
      points: [
        { x: 148, y: 668 },
        { x: 236, y: 694 },
        { x: 175, y: 760 },
      ],
      kick: { x: -130, y: 210 },
      flash: 0,
      cooldown: 0,
    },
    {
      side: 'right',
      points: [
        { x: 452, y: 668 },
        { x: 364, y: 694 },
        { x: 425, y: 760 },
      ],
      kick: { x: 130, y: 210 },
      flash: 0,
      cooldown: 0,
    },
  ];

  // Drop-target bank on the left of the open field.
  const targets = [
    { x: 118, y: 468, w: 20, h: 44, down: false, flash: 0 },
    { x: 146, y: 468, w: 20, h: 44, down: false, flash: 0 },
    { x: 174, y: 468, w: 20, h: 44, down: false, flash: 0 },
  ];

  // The spinner: a free-spinning bar the ball whips through.
  const spinner = { x: 300, y: 440, half: 36, angle: 0, spin: 0, cooldown: 0 };

  // The ramp: a raised arc the ball rides when it passes the gate fast.
  const rampGate = { x: 478, y: 408, r: 20, flash: 0, cooldown: 0 };

  // Lane rollovers above the flippers.
  const lanes = [
    { x: 50, y: 720, r: 14, name: 'OUT', lit: false, flash: 0 },
    { x: 122, y: 720, r: 14, name: 'IN', lit: false, flash: 0 },
    { x: 468, y: 720, r: 14, name: 'IN', lit: false, flash: 0 },
    { x: 524, y: 720, r: 14, name: 'OUT', lit: false, flash: 0 },
  ];

  return {
    width: TABLE_W,
    height: TABLE_H,
    walls,
    oneWays,
    bumpers,
    rollovers,
    slings,
    targets,
    spinner,
    rampGate,
    lanes,
    plunger: { x: 560, y: PLUNGER_REST_Y, charge: 0, charging: false },
  };
}
