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

const GRID_STEPS = [0.5, 0.25] as const;
const SAMPLE_STEP = 0.1;

function segmentClear(a: WalkPoint, b: WalkPoint, canWalk: (p: WalkPoint) => boolean): boolean {
  const distance = Math.hypot(a[0] - b[0], a[1] - b[1]);
  if (!Number.isFinite(distance) || distance / SAMPLE_STEP > 100_000) return false;
  const n = Math.max(1, Math.ceil(distance / SAMPLE_STEP));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (!canWalk([a[0] * (1 - t) + b[0] * t, a[1] * (1 - t) + b[1] * t])) return false;
  }
  return true;
}

/** Preserve valid floor taps; search the fine grid only when the point is obstructed. */
export function nearestWalkPoint(
  point: WalkPoint,
  canWalk: (p: WalkPoint) => boolean,
  radius = 3,
  step: number = GRID_STEPS[1],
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

/** Four-way A* with sampled endpoint joins and a finer fallback for narrow doors. */
export function findGridWalkPath(
  from: WalkPoint,
  to: WalkPoint,
  canWalk: (p: WalkPoint) => boolean,
  maxNodes = 5000,
): WalkPoint[] | null {
  if (![...from, ...to].every(Number.isFinite) || !canWalk(from) || !canWalk(to)) return null;
  if (Math.hypot(from[0] - to[0], from[1] - to[1]) / SAMPLE_STEP > 100_000) return null;
  if (!Number.isFinite(maxNodes) || maxNodes < 1) return null;
  const clear = (a: WalkPoint, b: WalkPoint) => segmentClear(a, b, canWalk);
  if (clear(from, to)) return [from, to];
  for (const step of GRID_STEPS) {
    const path = searchGrid(from, to, clear, Math.floor(maxNodes), step);
    if (path) return path;
  }
  return null;
}

type Node = { point: WalkPoint; cost: number; score: number; parent: Node | null };

function searchGrid(
  from: WalkPoint,
  to: WalkPoint,
  clear: (a: WalkPoint, b: WalkPoint) => boolean,
  maxNodes: number,
  step: number,
): WalkPoint[] | null {
  const key = (p: WalkPoint) => `${p[0]},${p[1]}`;
  const joins = (p: WalkPoint): WalkPoint[] => {
    const xs = [Math.floor(p[0] / step) * step, Math.ceil(p[0] / step) * step];
    const zs = [Math.floor(p[1] / step) * step, Math.ceil(p[1] / step) * step];
    const unique = new Map<string, WalkPoint>();
    for (const x of xs)
      for (const z of zs) {
        const candidate: WalkPoint = [x, z];
        if (clear(p, candidate)) unique.set(key(candidate), candidate);
      }
    return [...unique.values()];
  };
  const starts = joins(from);
  const ends = joins(to);
  if (!starts.length || !ends.length) return null;
  const endKeys = new Set(ends.map(key));
  const heuristic = (p: WalkPoint) => Math.hypot(p[0] - to[0], p[1] - to[1]);
  const costs = new Map<string, number>();
  const heap: Node[] = [];
  function push(node: Node) {
    let i = heap.length;
    heap.push(node);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heap[parent]!.score <= node.score) break;
      heap[i] = heap[parent]!;
      i = parent;
    }
    heap[i] = node;
  }
  function pop(): Node {
    const first = heap[0]!;
    const last = heap.pop()!;
    if (heap.length) {
      let i = 0;
      while (i * 2 + 1 < heap.length) {
        let child = i * 2 + 1;
        if (child + 1 < heap.length && heap[child + 1]!.score < heap[child]!.score) child++;
        if (heap[child]!.score >= last.score) break;
        heap[i] = heap[child]!;
        i = child;
      }
      heap[i] = last;
    }
    return first;
  }
  for (const point of starts) {
    const cost = Math.hypot(point[0] - from[0], point[1] - from[1]);
    costs.set(key(point), cost);
    push({ point, cost, score: cost + heuristic(point), parent: null });
  }
  let expanded = 0;
  let bestGoal: Node | null = null;
  let bestCost = Infinity;
  const directions = [
    [step, 0],
    [-step, 0],
    [0, step],
    [0, -step],
  ] as const;
  while (heap.length && expanded < maxNodes) {
    const node = pop();
    if (node.cost !== costs.get(key(node.point))) continue;
    if (node.score >= bestCost) break;
    expanded++;
    if (endKeys.has(key(node.point))) {
      bestGoal = node;
      bestCost = node.cost + heuristic(node.point);
      continue;
    }
    for (const [dx, dz] of directions) {
      const point: WalkPoint = [node.point[0] + dx, node.point[1] + dz];
      const id = key(point);
      const cost = node.cost + step;
      if (cost >= (costs.get(id) ?? Infinity) || !clear(node.point, point)) continue;
      costs.set(id, cost);
      push({ point, cost, score: cost + heuristic(point), parent: node });
    }
  }
  if (!bestGoal) return null;
  const path: WalkPoint[] = [];
  for (let node: Node | null = bestGoal; node; node = node.parent) path.push(node.point);
  return [from, ...path.reverse(), to].filter(
    (point, i, points) =>
      i === 0 || point[0] !== points[i - 1]![0] || point[1] !== points[i - 1]![1],
  );
}
