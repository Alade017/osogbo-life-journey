export type WalkPoint = readonly [number, number];

/** Compare routes in world units regardless of their grid resolution. */
export function walkPathDistance(path: readonly WalkPoint[]): number {
  let distance = 0;
  for (let index = 1; index < path.length; index++) {
    const previous = path[index - 1]!;
    const current = path[index]!;
    distance += Math.hypot(current[0] - previous[0], current[1] - previous[1]);
  }
  return distance;
}

/** Four-way routing with sampled endpoint joins and a quarter-unit fallback; never smooths across corners. */
export function findGridWalkPath(
  from: WalkPoint,
  to: WalkPoint,
  canWalk: (p: WalkPoint) => boolean,
  maxNodes = 5000,
): WalkPoint[] | null {
  if (![...from, ...to].every(Number.isFinite) || !canWalk(from) || !canWalk(to)) return null;
  return searchGrid(from, to, canWalk, maxNodes, 0.5) ??
    searchGrid(from, to, canWalk, maxNodes, 0.25);
}

function searchGrid(
  from: WalkPoint,
  to: WalkPoint,
  canWalk: (p: WalkPoint) => boolean,
  maxNodes: number,
  step: number,
): WalkPoint[] | null {
  const snap = (p: WalkPoint): WalkPoint => [
    Math.round(p[0] / step) * step,
    Math.round(p[1] / step) * step,
  ];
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
      [step, 0],
      [-step, 0],
      [0, step],
      [0, -step],
    ] as const) {
      const next: WalkPoint = [p[0] + dx, p[1] + dz];
      if (parents.has(key(next)) || !clear(p, next)) continue;
      parents.set(key(next), p);
      queue.push(next);
    }
  }
  return null;
}
