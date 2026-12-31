import type { NormalizedProgress } from './removeBackground';
import type { RemovalMode } from './removalModels';

export interface WorkerJob {
  file: File;
  mode: Exclude<RemovalMode, 'standard'>;
}

export type DetailMessage =
  | { progress: NormalizedProgress }
  | { blob: Blob }
  | { error: string };

let worker: Worker | undefined;

// The removal queue owns this worker exclusively for the duration of each job.
export function removeWithDetail(
  file: File,
  onProgress?: (progress: NormalizedProgress) => void,
  signal?: AbortSignal,
  mode: WorkerJob['mode'] = 'detail',
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const active = worker ??= new Worker(new URL('./detailWorker.ts', import.meta.url), { type: 'module' });
    const cleanup = () => {
      active.onmessage = null;
      active.onerror = null;
      active.onmessageerror = null;
      signal?.removeEventListener('abort', abort);
    };
    const fail = (error: unknown) => {
      cleanup();
      active.terminate();
      worker = undefined;
      reject(error);
    };
    const abort = () => fail(signal?.reason);
    signal?.addEventListener('abort', abort, { once: true });
    active.onmessage = ({ data }: MessageEvent<DetailMessage>) => {
      if ('progress' in data) onProgress?.(data.progress);
      else if ('error' in data) fail(new Error(data.error));
      else {
        cleanup();
        resolve(data.blob);
      }
    };
    active.onerror = (event) => fail(new Error(event.message || 'Model worker failed'));
    active.onmessageerror = () => fail(new Error('Could not read the model result'));
    try {
      active.postMessage({ file, mode } satisfies WorkerJob);
    } catch (error) {
      fail(error);
    }
  });
}
