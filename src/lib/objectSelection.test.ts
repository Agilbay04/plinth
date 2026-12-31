import { describe, expect, it } from 'vitest';
import { normalizePoint, selectionPath } from './objectSelection';

describe('object selection', () => {
  it('maps pointer coordinates into the image, not the viewport', () => {
    expect(normalizePoint(150, 50, { left: 50, top: 25, width: 200, height: 100 })).toEqual({ x: 0.5, y: 0.25 });
    expect(normalizePoint(5, 200, { left: 50, top: 25, width: 200, height: 100 })).toEqual({ x: 0, y: 1 });
  });

  it('projects the same region to the exported resolution', () => {
    const points = [{ x: .1, y: .2 }, { x: .8, y: .2 }, { x: .8, y: .7 }];
    expect(selectionPath(points, 200, 100)).toBe('M20 20L160 20L160 70Z');
  });

  it('does not accept a click or a line as a selection', () => {
    expect(selectionPath([{ x: .1, y: .1 }])).toBe('');
    expect(selectionPath([{ x: .1, y: .2 }, { x: .5, y: .2 }, { x: .8, y: .2 }])).toBe('');
  });
});
