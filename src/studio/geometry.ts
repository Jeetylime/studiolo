import { hitStroke } from './draw';
import type { Point, Rect } from '../types';
import type { StudioElement } from './types';

export const DEG = Math.PI / 180;

export function center(e: { x: number; y: number; w: number; h: number }): Point {
  return { x: e.x + e.w / 2, y: e.y + e.h / 2 };
}

export function rotatePoint(p: Point, c: Point, deg: number): Point {
  if (!deg) return p;
  const a = deg * DEG;
  const cos = Math.cos(a);
  const sin = Math.sin(a);
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return { x: c.x + dx * cos - dy * sin, y: c.y + dx * sin + dy * cos };
}

/** Four corners of an element in canvas space (tl, tr, br, bl). */
export function corners(e: StudioElement): Point[] {
  const c = center(e);
  return [
    { x: e.x, y: e.y },
    { x: e.x + e.w, y: e.y },
    { x: e.x + e.w, y: e.y + e.h },
    { x: e.x, y: e.y + e.h },
  ].map((p) => rotatePoint(p, c, e.rotation));
}

/** Axis-aligned bounds of an element, including rotation. */
export function aabb(e: StudioElement): Rect {
  if (!e.rotation) return { x: e.x, y: e.y, w: e.w, h: e.h };
  const pts = corners(e);
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function unionBounds(els: StudioElement[]): Rect | null {
  if (!els.length) return null;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const e of els) {
    const b = aabb(e);
    x0 = Math.min(x0, b.x);
    y0 = Math.min(y0, b.y);
    x1 = Math.max(x1, b.x + b.w);
    y1 = Math.max(y1, b.y + b.h);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

/** Convert a canvas point into the element's unrotated local space (origin top-left). */
export function toLocal(e: StudioElement, p: Point): Point {
  const q = rotatePoint(p, center(e), -e.rotation);
  return { x: q.x - e.x, y: q.y - e.y };
}

/** Whether canvas point `p` hits element `e`. `tol` is in canvas px. */
export function hitTest(e: StudioElement, p: Point, tol: number): boolean {
  const l = toLocal(e, p);
  if (e.type === 'line') {
    const half = Math.max(e.strokeWidth / 2, tol);
    return l.x >= -tol && l.x <= e.w + tol && Math.abs(l.y - e.h / 2) <= half + tol;
  }
  if (l.x < -tol || l.y < -tol || l.x > e.w + tol || l.y > e.h + tol) return false;
  // Strokes are mostly empty space: only the ink itself is clickable.
  if (e.type === 'draw') return hitStroke(e, l, tol);
  if (e.type === 'shape' && e.shape === 'ellipse') {
    const rx = e.w / 2 + tol;
    const ry = e.h / 2 + tol;
    const dx = l.x - e.w / 2;
    const dy = l.y - e.h / 2;
    return (dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) <= 1;
  }
  return true;
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// ---------------------------------------------------------------------------
// Snapping

export interface Guide {
  axis: 'x' | 'y';
  /** Canvas coordinate of the guide line. */
  pos: number;
  /**
   * Equal-spacing marker instead of a full line: each gap runs from `from` to
   * `to` along `axis`, drawn at cross-axis coordinate `at`.
   */
  gaps?: { from: number; to: number; at: number }[];
}

interface SnapTargets {
  xs: number[];
  ys: number[];
  /** Bounding boxes of the other visible elements, for equal-spacing snaps. */
  boxes: Rect[];
}

export function snapTargets(canvasW: number, canvasH: number, others: StudioElement[]): SnapTargets {
  const xs = [0, canvasW / 2, canvasW];
  const ys = [0, canvasH / 2, canvasH];
  const boxes: Rect[] = [];
  for (const o of others) {
    if (o.hidden) continue;
    const b = aabb(o);
    boxes.push(b);
    xs.push(b.x, b.x + b.w / 2, b.x + b.w);
    ys.push(b.y, b.y + b.h / 2, b.y + b.h);
  }
  return { xs, ys, boxes };
}

function best(values: number[], targets: number[], threshold: number): { delta: number; pos: number } | null {
  let out: { delta: number; pos: number } | null = null;
  for (const v of values) {
    for (const t of targets) {
      const d = t - v;
      if (Math.abs(d) <= threshold && (!out || Math.abs(d) < Math.abs(out.delta))) out = { delta: d, pos: t };
    }
  }
  return out;
}

type Axis = 'x' | 'y';
const lo = (r: Rect, a: Axis) => (a === 'x' ? r.x : r.y);
const len = (r: Rect, a: Axis) => (a === 'x' ? r.w : r.h);
const hi = (r: Rect, a: Axis) => lo(r, a) + len(r, a);
const other = (a: Axis): Axis => (a === 'x' ? 'y' : 'x');

/**
 * Equal-spacing snap along one axis. Looks at elements beside the moving box
 * (overlapping it on the other axis) and offers positions where the gap to a
 * neighbour matches a gap that already exists between two neighbours, or where
 * the box sits exactly midway between a left and a right neighbour.
 */
export function spacingSnap(box: Rect, boxes: Rect[], axis: Axis, threshold: number): { delta: number; gaps: { from: number; to: number; at: number }[] } | null {
  const o = other(axis);
  const row = boxes.filter((b) => lo(b, o) < hi(box, o) && hi(b, o) > lo(box, o)).sort((p, q) => lo(p, axis) - lo(q, axis));
  if (!row.length) return null;
  const at = (a: Rect, b: Rect) => (Math.max(lo(a, o), lo(b, o)) + Math.min(hi(a, o), hi(b, o))) / 2;
  // Gaps already present between neighbouring elements in this row
  const existing: { from: number; to: number; at: number }[] = [];
  for (let i = 0; i + 1 < row.length; i++) {
    const a = row[i];
    const b = row[i + 1];
    if (hi(a, axis) < lo(b, axis)) existing.push({ from: hi(a, axis), to: lo(b, axis), at: at(a, b) });
  }
  const start = lo(box, axis);
  const size = len(box, axis);
  let out: { delta: number; gaps: { from: number; to: number; at: number }[] } | null = null;
  const consider = (pos: number, gaps: (p: number) => { from: number; to: number; at: number }[]) => {
    const d = pos - start;
    if (Math.abs(d) <= threshold && (!out || Math.abs(d) < Math.abs(out.delta))) out = { delta: d, gaps: gaps(pos) };
  };
  const moved = (p: number): Rect => (axis === 'x' ? { ...box, x: p } : { ...box, y: p });
  for (const n of row) {
    for (const g of existing) {
      const gap = g.to - g.from;
      if (gap <= 0) continue;
      // After a neighbour
      consider(hi(n, axis) + gap, (p) => [g, { from: hi(n, axis), to: p, at: at(n, moved(p)) }]);
      // Before a neighbour
      consider(lo(n, axis) - gap - size, (p) => [g, { from: p + size, to: lo(n, axis), at: at(n, moved(p)) }]);
    }
  }
  // Midway between two neighbours
  for (const a of row) {
    for (const b of row) {
      const room = lo(b, axis) - hi(a, axis) - size;
      if (room <= 0) continue;
      consider(hi(a, axis) + room / 2, (p) => [
        { from: hi(a, axis), to: p, at: at(a, moved(p)) },
        { from: p + size, to: lo(b, axis), at: at(b, moved(p)) },
      ]);
    }
  }
  return out;
}

/** Snap a moving box. Returns the offset to apply and the guides to draw. */
export function snapBox(box: Rect, targets: SnapTargets, threshold: number): { dx: number; dy: number; guides: Guide[] } {
  const bx = best([box.x, box.x + box.w / 2, box.x + box.w], targets.xs, threshold);
  const by = best([box.y, box.y + box.h / 2, box.y + box.h], targets.ys, threshold);
  const guides: Guide[] = [];
  let dx = bx?.delta ?? 0;
  let dy = by?.delta ?? 0;
  // Equal spacing wins only when it is strictly closer than an edge/center snap,
  // so lining things up keeps priority.
  const sx = targets.boxes.length > 1 ? spacingSnap(box, targets.boxes, 'x', threshold) : null;
  const sy = targets.boxes.length > 1 ? spacingSnap(box, targets.boxes, 'y', threshold) : null;
  if (sx && (!bx || Math.abs(sx.delta) < Math.abs(bx.delta))) {
    dx = sx.delta;
    guides.push({ axis: 'x', pos: 0, gaps: sx.gaps });
  } else if (bx) guides.push({ axis: 'x', pos: bx.pos });
  if (sy && (!by || Math.abs(sy.delta) < Math.abs(by.delta))) {
    dy = sy.delta;
    guides.push({ axis: 'y', pos: 0, gaps: sy.gaps });
  } else if (by) guides.push({ axis: 'y', pos: by.pos });
  return { dx, dy, guides };
}

/** Snap single values (resize edges). */
export function snapValue(v: number, targets: number[], threshold: number): { value: number; pos: number | null } {
  const b = best([v], targets, threshold);
  return b ? { value: v + b.delta, pos: b.pos } : { value: v, pos: null };
}
