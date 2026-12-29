import { describe, expect, it } from 'vitest';
import {
  buildOutputFilename,
  clampQuality,
  isValidHexColor,
  resolveExportMime,
} from './export';

describe('buildOutputFilename', () => {
  it('appends -plinth with correct extension', () => {
    expect(buildOutputFilename('photo.png', 'png')).toBe('photo-plinth.png');
    expect(buildOutputFilename('photo.jpeg', 'webp')).toBe('photo-plinth.webp');
    expect(buildOutputFilename('my.photo.WEBP', 'png')).toBe('my.photo-plinth.png');
    expect(buildOutputFilename('no-extension', 'png')).toBe('no-extension-plinth.png');
    expect(buildOutputFilename('', 'webp')).toBe('image-plinth.webp');
  });
});

describe('resolveExportMime', () => {
  it('resolves PNG and WebP MIME types', () => {
    expect(resolveExportMime('png')).toBe('image/png');
    expect(resolveExportMime('webp')).toBe('image/webp');
  });
});

describe('clampQuality', () => {
  it('clamps to 0.5–1.0 range', () => {
    expect(clampQuality(0.1)).toBe(0.5);
    expect(clampQuality(0.5)).toBe(0.5);
    expect(clampQuality(0.8)).toBe(0.8);
    expect(clampQuality(1)).toBe(1);
    expect(clampQuality(2)).toBe(1);
    expect(clampQuality(Number.NaN)).toBe(0.9);
    expect(clampQuality(Number.POSITIVE_INFINITY)).toBe(0.9);
  });
});

describe('isValidHexColor', () => {
  it('validates 3- and 6-digit hex colors', () => {
    expect(isValidHexColor('#FFFFFF')).toBe(true);
    expect(isValidHexColor('#fff')).toBe(true);
    expect(isValidHexColor('#18181B')).toBe(true);
    expect(isValidHexColor('FFFFFF')).toBe(false);
    expect(isValidHexColor('#GGGGGG')).toBe(false);
    expect(isValidHexColor('#FFFF')).toBe(false);
    expect(isValidHexColor('')).toBe(false);
  });
});
