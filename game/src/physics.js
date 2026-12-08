// Circle physics for the pinball: the ball is a circle, everything it can hit
// is a segment or another circle. No engine, just closest-point tests and a
// reflect of the velocity along the contact normal.

export function clampSpeed(ball, max) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > max) {
    const k = max / speed;
    ball.vx *= k;
    ball.vy *= k;
  }
}

// Closest point on segment (ax,ay)-(bx,by) to (px,py).
export function closestOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { x: ax + t * dx, y: ay + t * dy };
}

/**
 * Push a circle out of a segment and reflect its velocity. Returns the impact
 * speed along the normal (0 when there was no hit). `rest` is restitution:
 * 0.3 for a dead wall, above 1 for a kicker that adds energy.
 */
export function collideSegment(ball, ax, ay, bx, by, rest) {
  const closest = closestOnSegment(ball.x, ball.y, ax, ay, bx, by);
  let nx = ball.x - closest.x;
  let ny = ball.y - closest.y;
  const dist = Math.hypot(nx, ny);
  if (dist >= ball.r || dist === 0) return 0;
  nx /= dist;
  ny /= dist;
  const overlap = ball.r - dist;
  ball.x += nx * overlap;
  ball.y += ny * overlap;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    const impact = -vn;
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
    return impact;
  }
  return 0;
}

/**
 * Push a circle out of a fixed circle (a pop bumper) and bounce off it.
 * Returns the impact speed, 0 when there was no hit.
 */
export function collideCircle(ball, cx, cy, r, rest) {
  let nx = ball.x - cx;
  let ny = ball.y - cy;
  const dist = Math.hypot(nx, ny);
  const min = ball.r + r;
  if (dist >= min || dist === 0) return 0;
  nx /= dist;
  ny /= dist;
  const overlap = min - dist;
  ball.x += nx * overlap;
  ball.y += ny * overlap;
  const vn = ball.vx * nx + ball.vy * ny;
  if (vn < 0) {
    const impact = -vn;
    ball.vx -= (1 + rest) * vn * nx;
    ball.vy -= (1 + rest) * vn * ny;
    return impact;
  }
  return 0;
}

// A point sensor: true while the ball's centre is inside the circle.
export function insideCircle(ball, cx, cy, r) {
  const dx = ball.x - cx;
  const dy = ball.y - cy;
  return dx * dx + dy * dy < r * r;
}
