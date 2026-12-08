// Nova Drift Pinball — table geometry, scoring and tuning in one place.
// The table is drawn in its own coordinate space (TABLE_W x TABLE_H) and the
// renderer scales it to whatever window the browser gives it.

export const TABLE_W = 600;
export const TABLE_H = 900;

export const BALL_R = 11;
export const GRAVITY = 1500; // table units per second squared
export const MAX_SPEED = 1800;
export const BALLS_PER_GAME = 3;

export const FLIPPER_LEN = 82;
export const FLIPPER_REST = 0.44; // radians below horizontal at rest
export const FLIPPER_UP = -0.5; // radians above horizontal when fired
export const FLIPPER_SPEED = 26; // radians per second while swinging

// Where the flippers sit; the drain is the gap between their tips.
export const FLIPPER_Y = 815;
export const LEFT_PIVOT = { x: 212, y: FLIPPER_Y };
export const RIGHT_PIVOT = { x: 388, y: FLIPPER_Y };
export const DRAIN_Y = 882;

// The plunger lane runs down the right edge of the table.
export const LANE_DIVIDER_X = 540;
export const LANE_RIGHT_X = 580;
export const PLUNGER_REST_Y = 845;

// Points for everything that can score.
export const SCORE = {
  bumper: 100,
  sling: 50,
  rollover: 250,
  lane: 250,
  spinner: 100,
  target: 500,
  targetBank: 1500,
  ramp: 1000,
  novaBonus: 5000,
  skillShot: 2500,
};

export const BEST_KEY = 'nova-drift-pinball-best';

// Neon palette for the table.
export const COLORS = {
  bgTop: '#0a0624',
  bgBottom: '#03030a',
  table: '#0d1030',
  tableEdge: '#19e3ff',
  wall: '#2a2f6e',
  bumper: '#ff2e88',
  bumperLit: '#ffd319',
  sling: '#ff9f1c',
  flipper: '#ffc53d',
  ball: '#ffffff',
  ballGlow: '#7df9ff',
  text: '#eaf6ff',
  dim: '#8b93c9',
  accent: '#19e3ff',
  magenta: '#ff2e88',
  amber: '#ffd319',
  green: '#3dff8e',
};

export const STEP = 1 / 120; // physics step, seconds
