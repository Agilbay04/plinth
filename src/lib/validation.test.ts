import { describe, expect, it } from 'vitest';
import {
  MAX_FILE_SIZE_BYTES,
  formatBytes,
  getExtensionFromMime,
  validateImageFile,
} from './validation';

describe('validateImageFile', () => {
  it('accepts PNG, JPEG, and WebP by MIME', () => {
    expect(validateImageFile({ name: 'a.png', size: 100, type: 'image/png' })).toEqual({
      ok: true,
      mimeType: 'image/png',
    });
    expect(validateImageFile({ name: 'a.jpg', size: 100, type: 'image/jpeg' })).toEqual({
      ok: true,
      mimeType: 'image/jpeg',
    });
    expect(validateImageFile({ name: 'a.webp', size: 100, type: 'image/webp' })).toEqual({
      ok: true,
      mimeType: 'image/webp',
    });
  });

  it('rejects unsupported MIME types', () => {
    const result = validateImageFile({ name: 'a.gif', size: 100, type: 'image/gif' });
    expect(result.ok).toBe(false);
  });

  it('uses extension fallback when MIME is empty', () => {
    expect(validateImageFile({ name: 'photo.JPG', size: 100, type: '' })).toEqual({
      ok: true,
      mimeType: 'image/jpeg',
    });
    expect(validateImageFile({ name: 'photo.webp', size: 100, type: 'application/octet-stream' })).toEqual({
      ok: true,
      mimeType: 'image/webp',
    });
  });

  it('rejects mismatched image MIME and extension', () => {
    expect(validateImageFile({ name: 'a.png', size: 100, type: 'image/gif' }).ok).toBe(false);
  });

  it('accepts exactly 15 MB and rejects over limit', () => {
    expect(
      validateImageFile({ name: 'a.png', size: MAX_FILE_SIZE_BYTES, type: 'image/png' }).ok,
    ).toBe(true);
    expect(
      validateImageFile({ name: 'a.png', size: MAX_FILE_SIZE_BYTES + 1, type: 'image/png' }).ok,
    ).toBe(false);
  });

  it('rejects empty files', () => {
    expect(validateImageFile({ name: 'a.png', size: 0, type: 'image/png' }).ok).toBe(false);
  });
});

describe('formatBytes', () => {
  it('formats bytes and larger units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(15 * 1024 * 1024)).toBe('15 MB');
    expect(formatBytes(2.5 * 1024 * 1024)).toBe('2.5 MB');
  });
});

describe('getExtensionFromMime', () => {
  it('maps allowed MIME types', () => {
    expect(getExtensionFromMime('image/png')).toBe('png');
    expect(getExtensionFromMime('image/jpeg')).toBe('jpg');
    expect(getExtensionFromMime('image/webp')).toBe('webp');
    expect(getExtensionFromMime('image/gif')).toBe('');
  });
});
