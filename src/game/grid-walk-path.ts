export type WalkPoint = readonly [number, number];
/** Four-way half-unit routing with sampled endpoint joins; never smooths across corners. */
export function findGridWalkPath(
  from: WalkPoint,
  to: WalkPoint,
  canWalk: (p: WalkPoint) => boolean,
  maxNodes = 5000,
): WalkPoint[] | null {
  const snap = (p: WalkPoint): WalkPoint => [Math.round(p[0] * 2) / 2, Math.round(p[1] * 2) / 2];
  const start = snap(from),
    end = snap(to),
    key = (p: WalkPoint) => `${p[0]},${p[1]}`;
  const clear = (a: WalkPoint, b: WalkPoint) => {
    const n = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.1));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (!canWalk([a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t])) return false;
    }
    return true;
  };
  if (![...from, ...to].every(Number.isFinite) || !clear(from, start) || !clear(end, to))
    return null;
  const queue: WalkPoint[] = [start],
    parents = new Map<string, WalkPoint | null>([[key(start), null]]);
  for (let i = 0; i < queue.length && i < maxNodes; i++) {
    const p = queue[i]!;
    if (key(p) === key(end)) {
      const path: WalkPoint[] = [];
      for (let at: WalkPoint | null = p; at; at = parents.get(key(at)) ?? null) path.push(at);
      return [from, ...path.reverse(), to];
    }
    for (const [dx, dz] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ] as const) {
      const next: WalkPoint = [p[0] + dx, p[1] + dz];
      if (parents.has(key(next)) || !clear(p, next)) continue;
      parents.set(key(next), p);
      queue.push(next);
    }
  }
  return null;
}

export function nearestWalkPoint(
  point: WalkPoint,
  canWalk: (p: WalkPoint) => boolean,
  radius = 3,
  step: number = 0.25,
): WalkPoint | null {
  if (
    !point.every(Number.isFinite) ||
    !Number.isFinite(radius) ||
    radius < 0 ||
    !Number.isFinite(step) ||
    step <= 0
  )
    return null;
  if (canWalk(point)) return point;
  const limit = Math.min(256, Math.ceil(radius / step));
  let best: WalkPoint | null = null;
  let bestDistance = radius;
  for (let ring = 1; ring <= limit; ring++) {
    const consider = (dx: number, dz: number) => {
      const distance = Math.hypot(dx, dz) * step;
      if (distance > bestDistance || (best && distance === bestDistance)) return;
      const candidate: WalkPoint = [point[0] + dx * step, point[1] + dz * step];
      if (canWalk(candidate)) {
        best = candidate;
        bestDistance = distance;
      }
    };
    for (let offset = -ring; offset <= ring; offset++) {
      consider(-ring, offset);
      consider(ring, offset);
    }
    for (let offset = -ring + 1; offset < ring; offset++) {
      consider(offset, -ring);
      consider(offset, ring);
    }
    if (best && ring * step >= bestDistance) break;
  }
  return best;
}
