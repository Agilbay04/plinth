import { removeBackground as imglyRemoveBackground } from '@imgly/background-removal';

export interface NormalizedProgress {
  stage: string;
  percent: number;
}

export function normalizeProgress(
  key: string,
  current: number,
  total: number,
): NormalizedProgress {
  const safeTotal = total > 0 ? total : 1;
  const ratio = Math.min(1, Math.max(0, current / safeTotal));
  const percent = Math.round(ratio * 100);

  if (key.startsWith('fetch:')) {
    return { stage: 'Downloading model', percent };
  }
  if (key.startsWith('compute:inference') || key.startsWith('compute:')) {
    return { stage: 'Removing background', percent };
  }
  return { stage: 'Processing', percent };
}

export async function removeImageBackground(
  file: File,
  onProgress?: (progress: NormalizedProgress) => void,
): Promise<Blob> {
  return imglyRemoveBackground(file, {
    progress: (key: string, current: number, total: number) => {
      onProgress?.(normalizeProgress(key, current, total));
    },
    output: { format: 'image/png', quality: 1 },
  });
}
