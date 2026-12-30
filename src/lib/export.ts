import {
  clampCrop,
  orientedSize,
  type CropRect,
  type TransformState,
} from './crop';

export type OutputFormat = 'png' | 'webp';

export function resolveExportMime(format: OutputFormat): 'image/png' | 'image/webp' {
  return format === 'webp' ? 'image/webp' : 'image/png';
}

export function buildOutputFilename(originalName: string, format: OutputFormat): string {
  const ext = format === 'webp' ? 'webp' : 'png';
  const raw = (originalName ?? '').trim();
  const base = raw.replace(/\.[^.]*$/, '').trim();
  const safeBase = base.length > 0 ? base : 'image';
  return `${safeBase}-plinth.${ext}`;
}

export function clampQuality(value: number): number {
  if (!Number.isFinite(value)) return 0.9;
  if (value < 0.5) return 0.5;
  if (value > 1) return 1;
  return value;
}

export function isValidHexColor(value: string): boolean {
  return /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(value.trim());
}

export interface RenderCutoutOptions {
  format: OutputFormat;
  quality?: number;
  backgroundColor?: string | null;
  transform?: TransformState;
  crop?: CropRect | null;
}

const IDENTITY_TRANSFORM: TransformState = {
  rotation: 0,
  flipHorizontal: false,
  flipVertical: false,
};

export async function renderCutoutToBlob(
  imageUrl: string,
  options: RenderCutoutOptions,
): Promise<Blob> {
  const img = await loadImage(imageUrl);
  const natural = { width: img.naturalWidth, height: img.naturalHeight };
  const transform = options.transform ?? IDENTITY_TRANSFORM;
  const oriented = orientedSize(natural, transform.rotation);
  const crop = clampCrop(options.crop ?? { x: 0, y: 0, width: oriented.width, height: oriented.height }, oriented);

  const orientedCanvas = document.createElement('canvas');
  orientedCanvas.width = oriented.width;
  orientedCanvas.height = oriented.height;
  const octx = orientedCanvas.getContext('2d');
  if (!octx) throw new Error('Canvas is not available in this browser.');

  octx.translate(oriented.width / 2, oriented.height / 2);
  if (transform.flipHorizontal) octx.scale(-1, 1);
  if (transform.flipVertical) octx.scale(1, -1);
  octx.rotate((transform.rotation * Math.PI) / 180);
  octx.drawImage(img, -natural.width / 2, -natural.height / 2);

  const out = document.createElement('canvas');
  out.width = crop.width;
  out.height = crop.height;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser.');
  if (options.backgroundColor && isValidHexColor(options.backgroundColor)) {
    ctx.fillStyle = options.backgroundColor;
    ctx.fillRect(0, 0, out.width, out.height);
  }
  ctx.drawImage(orientedCanvas, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);

  const mime = resolveExportMime(options.format);
  const quality = options.format === 'webp' ? clampQuality(options.quality ?? 0.9) : undefined;
  return new Promise<Blob>((resolve, reject) => {
    out.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Export failed. Please try again.'));
      },
      mime,
      quality,
    );
  });
}

export async function renderOrientedPreviewUrl(
  imageUrl: string,
  transform: TransformState,
): Promise<string> {
  const img = await loadImage(imageUrl);
  const natural = { width: img.naturalWidth, height: img.naturalHeight };
  const oriented = orientedSize(natural, transform.rotation);
  const canvas = document.createElement('canvas');
  canvas.width = oriented.width;
  canvas.height = oriented.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser.');
  ctx.translate(oriented.width / 2, oriented.height / 2);
  if (transform.flipHorizontal) ctx.scale(-1, 1);
  if (transform.flipVertical) ctx.scale(1, -1);
  ctx.rotate((transform.rotation * Math.PI) / 180);
  ctx.drawImage(img, -natural.width / 2, -natural.height / 2);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  );
  if (!blob) throw new Error('Preview render failed. Please try again.');
  return URL.createObjectURL(blob);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load the cutout image for export.'));
    img.src = src;
  });
}
