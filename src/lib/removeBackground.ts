import { removeBackground as imglyRemoveBackground } from '@imgly/background-removal';

import type { RemovalMode } from './removalModels';

export type ProgressStage = 'Downloading model' | 'Downloading BiRefNet' | 'Downloading BiRefNet-Lite'
  | 'Preparing image' | 'Removing background' | 'Applying mask' | 'Applying object selection' | 'Encoding result' | 'Processing';

export interface NormalizedProgress {
  stage: ProgressStage;
  percent: number | null;
}

export function normalizeProgress(
  key: string,
  current: number,
  total: number,
): NormalizedProgress {
  const percent = Number.isFinite(current) && Number.isFinite(total) && total > 0
    ? Math.round(Math.min(1, Math.max(0, current / total)) * 100)
    : null;

  if (key.startsWith('fetch:')) {
    // The engine reports bytes per asset, not across all downloads.
    return { stage: 'Downloading model', percent: null };
  }
  if (key === 'compute:decode') return { stage: 'Preparing image', percent: null };
  if (key === 'compute:inference') return { stage: 'Removing background', percent };
  if (key === 'compute:mask') return { stage: 'Applying mask', percent };
  if (key === 'compute:encode') return { stage: 'Encoding result', percent };
  return { stage: 'Processing', percent };
}

// IMG.LY memoizes its configuration, ignoring functions in the cache key.
// Keep one callback and run jobs in order so events reach the active caller.
let queue: Promise<unknown> = Promise.resolve();
let listener: ((progress: NormalizedProgress) => void) | undefined;
const engineConfig = {
  model: 'isnet_fp16' as const,
  progress: (key: string, current: number, total: number) => listener?.(normalizeProgress(key, current, total)),
  output: { format: 'image/png' as const, quality: 1 },
};

export function removeImageBackground(
  file: File,
  onProgress?: (progress: NormalizedProgress) => void,
  mode: RemovalMode = 'standard',
  signal?: AbortSignal,
): Promise<Blob> {
  const job = queue.then(async () => {
    signal?.throwIfAborted();
    if (mode !== 'standard') {
      const { removeWithDetail } = await import('./detailRemoval');
      return removeWithDetail(file, onProgress, signal, mode);
    }
    listener = onProgress;
    try {
      return await imglyRemoveBackground(file, engineConfig);
    } finally {
      listener = undefined;
    }
  });
  queue = job.catch(() => undefined);
  return job;
}
