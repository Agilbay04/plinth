import type { Message, Params } from './i18n';

export const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024;

export const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

export interface FileLike {
  name: string;
  size: number;
  type: string;
}

export type ValidationResult =
  | { ok: true; mimeType: AllowedMimeType }
  | { ok: false; error: Message; params?: Params };

const EXTENSION_TO_MIME: Record<string, AllowedMimeType> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

export function getExtensionFromMime(mime: string): string {
  switch (mime) {
    case 'image/png':
      return 'png';
    case 'image/jpeg':
      return 'jpg';
    case 'image/webp':
      return 'webp';
    default:
      return '';
  }
}

export function mimeFromExtension(name: string): AllowedMimeType | null {
  const dot = name.lastIndexOf('.');
  if (dot < 0 || dot === name.length - 1) return null;
  const ext = name.slice(dot + 1).toLowerCase();
  return EXTENSION_TO_MIME[ext] ?? null;
}

export function validateImageFile(file: FileLike): ValidationResult {
  if (!file || typeof file.size !== 'number' || file.size < 0) {
    return { ok: false, error: 'That file could not be read. Try a different image.' };
  }
  if (file.size === 0) {
    return { ok: false, error: 'That file is empty. Choose a PNG, JPG, or WebP image.' };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: 'File is {size}, over the 15 MB limit. Choose a smaller image.',
      params: { size: formatBytes(file.size) },
    };
  }

  const type = (file.type ?? '').toLowerCase();
  if ((ALLOWED_MIME_TYPES as readonly string[]).includes(type)) {
    return { ok: true, mimeType: type as AllowedMimeType };
  }

  // Safe extension fallback: only when MIME is missing/unknown, and extension agrees.
  const fromExt = mimeFromExtension(file.name ?? '');
  if (fromExt) {
    // Reject clearly wrong declared types (e.g. image/gif with .png name).
    if (type && type.startsWith('image/') && type !== fromExt) {
      return {
        ok: false,
        error: 'Unsupported file type. Use PNG, JPG, or WebP.',
      };
    }
    return { ok: true, mimeType: fromExt };
  }

  return { ok: false, error: 'Unsupported file type. Use PNG, JPG, or WebP.' };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const units = ['KB', 'MB', 'GB'] as const;
  let value = bytes;
  let unitIndex = -1;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const formatted = value >= 100 ? value.toFixed(0) : value.toFixed(1).replace(/\.0$/, '');
  return `${formatted} ${units[unitIndex]}`;
}
