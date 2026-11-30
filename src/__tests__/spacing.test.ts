import { describe, expect, it } from 'vitest';
import { snapBox, spacingSnap } from '../studio/geometry';

const box = (x: number, y: number, w = 100, h = 100) => ({ x, y, w, h });

describe('spacingSnap', () => {
  it('repeats an existing gap after the last element in a row', () => {
    // A at 0..100, B at 150..250 (gap 50). Dragging C near 300 should land on 300.
    const r = spacingSnap(box(304, 0), [box(0, 0), box(150, 0)], 'x', 8);
    expect(r?.delta).toBe(-4);
    expect(r?.gaps).toHaveLength(2);
  });

  it('centers between two neighbours', () => {
    // Neighbours at 0..100 and 400..500: midpoint position for a 100-wide box is 200.
    const r = spacingSnap(box(205, 0), [box(0, 0), box(400, 0)], 'x', 8);
    expect(r?.delta).toBe(-5);
  });

  it('ignores elements that are not beside the box', () => {
    expect(spacingSnap(box(304, 500), [box(0, 0), box(150, 0)], 'x', 8)).toBeNull();
  });

  it('prefers edge alignment when it is as close as equal spacing', () => {
    const targets = { xs: [300], ys: [], boxes: [box(0, 0), box(150, 0)] };
    const r = snapBox(box(304, 0), targets, 8);
    expect(r.dx).toBe(-4);
    expect(r.guides[0].gaps).toBeUndefined();
  });
});
