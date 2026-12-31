export interface SelectionPoint { x: number; y: number }
export type SelectionLoop = readonly SelectionPoint[];
export type ObjectSelection = readonly SelectionLoop[];

export function normalizePoint(x: number, y: number, box: { left: number; top: number; width: number; height: number }): SelectionPoint {
  const clamp = (value: number) => Math.max(0, Math.min(1, value));
  return { x: clamp((x - box.left) / (box.width || 1)), y: clamp((y - box.top) / (box.height || 1)) };
}

export function selectionPath(points: SelectionLoop, width = 1, height = 1): string {
  if (points.length < 3) return '';
  const area = points.reduce((sum, p, i) => {
    const next = points[(i + 1) % points.length]!;
    return sum + p.x * next.y - next.x * p.y;
  }, 0);
  if (Math.abs(area) < 0.0002) return '';
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x * width} ${p.y * height}`).join('') + 'Z';
}

// Intersect the existing foreground alpha with the drawn region, at native resolution.
export async function applyObjectSelection(blob: Blob, selection: ObjectSelection): Promise<Blob> {
  const image = await createImageBitmap(blob);
  const canvas = document.createElement('canvas');
  try {
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d');
    const paths = selection.map((loop) => selectionPath(loop, image.width, image.height)).filter(Boolean);
    if (!context || !paths.length) throw new Error('Invalid object selection');
    // Paint each area into the same mask; overlaps add coverage instead of cutting a hole.
    for (const path of paths) context.fill(new Path2D(path), 'evenodd');
    context.globalCompositeOperation = 'source-in';
    context.drawImage(image, 0, 0);
    return await new Promise<Blob>((resolve, reject) => canvas.toBlob(
      (result) => result ? resolve(result) : reject(new Error('Could not encode selection')), 'image/png',
    ));
  } finally {
    image.close();
    canvas.width = 0;
    canvas.height = 0;
  }
}
