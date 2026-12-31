import { afterEach, expect, it, vi } from 'vitest';
import { removeWithDetail } from './detailRemoval';

const fixture = new File([], 'fixture.png', { type: 'image/png' });

afterEach(() => vi.unstubAllGlobals());

it('terminates a cancelled Detail job and can start a fresh worker', async () => {
  const workers: FakeWorker[] = [];
  class FakeWorker {
    onmessage: ((event: MessageEvent) => void) | null = null;
    terminate = vi.fn();
    postMessage = vi.fn();
    constructor() { workers.push(this); }
  }
  vi.stubGlobal('Worker', FakeWorker);

  const controller = new AbortController();
  const cancelled = removeWithDetail(fixture, undefined, controller.signal);
  controller.abort();
  await expect(cancelled).rejects.toMatchObject({ name: 'AbortError' });
  expect(workers[0]?.terminate).toHaveBeenCalledOnce();
  expect(workers[0]?.onmessage).toBeNull();

  const retry = new AbortController();
  const result = removeWithDetail(fixture, undefined, retry.signal);
  expect(workers[1]?.postMessage).toHaveBeenCalledWith({ file: fixture, mode: 'detail' });
  const blob = new Blob(['result'], { type: 'image/png' });
  workers[1]?.onmessage?.(new MessageEvent('message', { data: { blob } }));
  await expect(result).resolves.toBe(blob);
  retry.abort();
  expect(workers[1]?.terminate).not.toHaveBeenCalled();
});
