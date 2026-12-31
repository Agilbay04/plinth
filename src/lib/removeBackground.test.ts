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

vi.mock('./detailRemoval', () => ({
  removeWithDetail: async (_file: File, progress?: (value: { stage: string; percent: null }) => void, _signal?: AbortSignal, mode = 'detail') => {
    progress?.({ stage: 'Removing background', percent: null });
    return new Blob([`${mode}-cutout`], { type: 'image/png' });
  },
}));

it('uses the Detail engine only when requested', async () => {
  const file = new File([], 'fixture.png', { type: 'image/png' });
  const progress = vi.fn();
  const detail = await removeImageBackground(file, progress, 'detail');
  expect(await detail.text()).toBe('detail-cutout');
  expect(progress).toHaveBeenCalledWith({ stage: 'Removing background', percent: null });
  expect(await (await removeImageBackground(file)).text()).toBe('');
});

it('routes BiRefNet full to its own model instead of the Lite variant', async () => {
  const file = new File([], 'fixture.png', { type: 'image/png' });
  expect(await (await removeImageBackground(file, undefined, 'full')).text()).toBe('full-cutout');
});

it('does not start a queued Detail job after it is cancelled', async () => {
  const file = new File([], 'fixture.png', { type: 'image/png' });
  const cancel = new AbortController();
  const progress = vi.fn();
  const active = removeImageBackground(file);
  const queued = removeImageBackground(file, progress, 'detail', cancel.signal);
  cancel.abort();
  await expect(queued).rejects.toMatchObject({ name: 'AbortError' });
  await active;
  expect(progress).not.toHaveBeenCalled();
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
