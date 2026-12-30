import { describe, expect, it, vi } from 'vitest';
import { normalizeProgress, removeImageBackground } from './removeBackground';

vi.mock('@imgly/background-removal', () => {
  let cached: { progress: (key: string, current: number, total: number) => void } | undefined;
  return { removeBackground: async (_file: File, options: NonNullable<typeof cached>) => {
    // IMG.LY caches the first config under JSON.stringify(config), which omits callbacks.
    cached ??= options;
    cached.progress('compute:inference', 1, 4);
    await Promise.resolve();
    cached.progress('compute:encode', 4, 4);
    return new Blob([], { type: 'image/png' });
  } };
});

describe('background removal progress', () => {
  it('routes cached engine callbacks to each image, including overlapping requests', async () => {
    const file = new File([], 'fixture.png', { type: 'image/png' });
    const first = vi.fn();
    const second = vi.fn();
    await Promise.all([removeImageBackground(file, first), removeImageBackground(file, second)]);
    for (const listener of [first, second]) {
      expect(listener.mock.calls.map(([progress]) => progress.percent)).toEqual([25, 100]);
    }
  });

  it('does not report a fake zero for preparation or unknown totals', () => {
    expect(normalizeProgress('compute:decode', 0, 4)).toEqual({ stage: 'Preparing image', percent: null });
    expect(normalizeProgress('fetch:model', 0, 0).percent).toBeNull();
    expect(normalizeProgress('fetch:model', 3, 4).percent).toBeNull();
    expect(normalizeProgress('compute:mask', 2, 4).stage).toBe('Applying mask');
  });
});
