import { describe, expect, it } from 'vitest';
import {
  clampCrop,
  containFit,
  clampCropToOriented,
  displayToNaturalRect,
  fitCropToAspect,
  flipCropHorizontal,
  flipCropVertical,
  rotateCropBy,
  rotateCropCcw,
  rotateCropCw,
  fullCrop,
  isFullCrop,
  largestCenteredCrop,
  moveCrop,
  naturalToDisplayRect,
  normalizeRotation,
  orientedSize,
  resetCropState,
  resizeCrop,
  rotateBy,
  rotateTransformBy,
  type CropRect,
  type ImageSize,
} from './crop';

const BOUNDS = { width: 1000, height: 800 };

describe('normalizeRotation / rotateBy', () => {
  it('normalizes to 0/90/180/270', () => {
    expect(normalizeRotation(0)).toBe(0);
    expect(normalizeRotation(90)).toBe(90);
    expect(normalizeRotation(450)).toBe(90);
    expect(normalizeRotation(-90)).toBe(270);
    expect(normalizeRotation(360)).toBe(0);
    expect(normalizeRotation(180)).toBe(180);
  });

  it('rotates by quarter turns', () => {
    expect(rotateBy(0, 90)).toBe(90);
    expect(rotateBy(270, 90)).toBe(0);
    expect(rotateBy(0, -90)).toBe(270);
    expect(rotateBy(90, -90)).toBe(0);
  });

  it('rotates an existing screen-space flip along with the image', () => {
    const flipped = { rotation: 0 as const, flipHorizontal: true, flipVertical: false };
    for (const delta of [-90, 90]) {
      const turned = rotateTransformBy(flipped, delta);
      expect(turned).toEqual({ rotation: delta < 0 ? 270 : 90, flipHorizontal: false, flipVertical: true });
      expect(rotateTransformBy(turned, -delta)).toEqual(flipped);
    }
    expect(rotateTransformBy(flipped, 180)).toEqual({ ...flipped, rotation: 180 });
  });
});

describe('orientedSize', () => {
  it('swaps dimensions at 90/270 only', () => {
    expect(orientedSize(BOUNDS, 0)).toEqual({ width: 1000, height: 800 });
    expect(orientedSize(BOUNDS, 90)).toEqual({ width: 800, height: 1000 });
    expect(orientedSize(BOUNDS, 180)).toEqual({ width: 1000, height: 800 });
    expect(orientedSize(BOUNDS, 270)).toEqual({ width: 800, height: 1000 });
  });
});

describe('clampCrop', () => {
  it('clamps position and size to bounds', () => {
    expect(clampCrop({ x: -50, y: 900, width: 2000, height: 2000 }, BOUNDS)).toEqual({
      x: 0,
      y: 0,
      width: 1000,
      height: 800,
    });
    expect(clampCrop({ x: 950, y: 750, width: 100, height: 100 }, BOUNDS)).toEqual({
      x: 900,
      y: 700,
      width: 100,
      height: 100,
    });
  });

  it('enforces a minimum size of 1', () => {
    const result = clampCrop({ x: 10, y: 10, width: 0, height: 0 }, BOUNDS);
    expect(result.width).toBe(1);
    expect(result.height).toBe(1);
  });
});

describe('fitCropToAspect / largestCenteredCrop', () => {
  it('locks 1:1 to a square fitting bounds', () => {
    const rect = fitCropToAspect({ x: 0, y: 0, width: 600, height: 600 }, BOUNDS, '1:1');
    expect(rect.width).toBe(rect.height);
    expect(rect.width).toBeLessThanOrEqual(800);
  });

  it('largest centered 16:9 fills width in a taller image', () => {
    const rect = largestCenteredCrop({ width: 1600, height: 1600 }, '16:9');
    expect(rect.width).toBe(1600);
    expect(rect.height).toBe(900);
    expect(rect.x).toBe(0);
    expect(rect.y).toBe(350);
  });

  it('free preset returns the full crop for largestCenteredCrop', () => {
    expect(largestCenteredCrop(BOUNDS, 'free')).toEqual(fullCrop(BOUNDS));
  });

  it('4:5 ratio is width/height = 0.8', () => {
    const rect = largestCenteredCrop(BOUNDS, '4:5');
    expect(rect.width / rect.height).toBeCloseTo(0.8, 5);
  });
});

describe('moveCrop', () => {
  it('moves and clamps to bounds', () => {
    expect(moveCrop({ x: 100, y: 100, width: 200, height: 200 }, 50, -30, BOUNDS)).toEqual({
      x: 150,
      y: 70,
      width: 200,
      height: 200,
    });
    expect(moveCrop({ x: 900, y: 100, width: 200, height: 200 }, 500, 0, BOUNDS).x).toBe(800);
  });
});

describe('resizeCrop', () => {
  const rect = { x: 100, y: 100, width: 200, height: 200 };

  it('resizes from the southeast corner in free mode', () => {
    expect(resizeCrop(rect, 'se', 50, 30, BOUNDS, 'free')).toEqual({
      x: 100,
      y: 100,
      width: 250,
      height: 230,
    });
  });

  it('resizes from the northwest corner keeping the opposite corner fixed', () => {
    expect(resizeCrop(rect, 'nw', 20, 10, BOUNDS, 'free')).toEqual({
      x: 120,
      y: 110,
      width: 180,
      height: 190,
    });
  });

  it('locks aspect ratio on corner resize', () => {
    const result = resizeCrop(rect, 'se', 100, 0, BOUNDS, '1:1');
    expect(result.width).toBe(result.height);
  });

  it('clamps resized crop to bounds', () => {
    const result = resizeCrop(rect, 'se', 5000, 5000, BOUNDS, 'free');
    expect(result.x + result.width).toBeLessThanOrEqual(BOUNDS.width);
    expect(result.y + result.height).toBeLessThanOrEqual(BOUNDS.height);
  });
});

describe('clampCropToOriented', () => {
  it('re-clamps crop when rotation swaps bounds', () => {
    const crop = { x: 800, y: 0, width: 200, height: 800 };
    const result = clampCropToOriented(crop, BOUNDS, 90, 'free');
    // Oriented bounds are 800x1000, so x=800 cannot stand.
    expect(result.x + result.width).toBeLessThanOrEqual(800);
    expect(result.height).toBeLessThanOrEqual(1000);
  });
});

describe('display <-> natural scaling', () => {
  it('scales display rect to natural pixels', () => {
    const natural = { width: 2000, height: 1600 };
    const display = { width: 500, height: 400 };
    expect(displayToNaturalRect({ x: 50, y: 40, width: 100, height: 80 }, display, natural)).toEqual({
      x: 200,
      y: 160,
      width: 400,
      height: 320,
    });
  });

  it('round-trips through naturalToDisplayRect', () => {
    const natural = { width: 2000, height: 1600 };
    const display = { width: 500, height: 400 };
    const rect = { x: 200, y: 160, width: 400, height: 320 };
    expect(naturalToDisplayRect(rect, display, natural)).toEqual({
      x: 50,
      y: 40,
      width: 100,
      height: 80,
    });
  });
});

describe('containFit', () => {
  it('fits portrait inside a shorter panel by height (736x1544)', () => {
    const fit = containFit({ width: 900, height: 400 }, { width: 736, height: 1544 });
    expect(fit.height).toBeLessThanOrEqual(400);
    expect(fit.width).toBeLessThanOrEqual(900);
    expect(fit.width / fit.height).toBeCloseTo(736 / 1544, 2);
  });

  it('fits landscape inside a narrower panel by width', () => {
    const fit = containFit({ width: 400, height: 900 }, { width: 1544, height: 736 });
    expect(fit.width).toBeLessThanOrEqual(400);
    expect(fit.height).toBeLessThanOrEqual(900);
    expect(fit.width / fit.height).toBeCloseTo(1544 / 736, 2);
  });

  it('returns 0x0 for empty container or natural size', () => {
    expect(containFit({ width: 0, height: 100 }, BOUNDS)).toEqual({ width: 0, height: 0 });
    expect(containFit(BOUNDS, { width: 0, height: 0 })).toEqual({ width: 0, height: 0 });
  });
});

describe('mathematical crop rotation/flip', () => {
  const PORTRAIT = { width: 736, height: 1544 };
  const full = fullCrop(PORTRAIT);

  it('+90 CW on full 736x1544 yields 1544x736', () => {
    expect(rotateCropCw(full, PORTRAIT)).toEqual({
      x: 0,
      y: 0,
      width: 1544,
      height: 736,
    });
    expect(rotateCropBy(full, PORTRAIT, 90)).toEqual({
      x: 0,
      y: 0,
      width: 1544,
      height: 736,
    });
  });

  it('4x +90 round-trips back to exact 736x1544 crop', () => {
    let rect: CropRect = full;
    let bounds: ImageSize = PORTRAIT;
    for (let i = 0; i < 4; i++) {
      rect = rotateCropCw(rect, bounds);
      bounds = { width: bounds.height, height: bounds.width };
    }
    expect(rect).toEqual(full);
    expect(bounds).toEqual(PORTRAIT);
  });

  it('+90 then -90 round-trips a custom crop accurately', () => {
    const custom: CropRect = { x: 100, y: 200, width: 300, height: 400 };
    const rotated = rotateCropCw(custom, PORTRAIT);
    expect(rotated).toEqual({
      x: PORTRAIT.height - (200 + 400),
      y: 100,
      width: 400,
      height: 300,
    });
    const back = rotateCropCcw(rotated, { width: 1544, height: 736 });
    expect(back).toEqual(custom);
  });

  it('flip H/V mirrors coordinates without changing dimensions', () => {
    const custom: CropRect = { x: 100, y: 200, width: 300, height: 400 };
    expect(flipCropHorizontal(custom, PORTRAIT)).toEqual({
      x: 736 - (100 + 300),
      y: 200,
      width: 300,
      height: 400,
    });
    expect(flipCropVertical(custom, PORTRAIT)).toEqual({
      x: 100,
      y: 1544 - (200 + 400),
      width: 300,
      height: 400,
    });
    expect(flipCropHorizontal(flipCropHorizontal(custom, PORTRAIT), PORTRAIT)).toEqual(custom);
    expect(flipCropVertical(flipCropVertical(custom, PORTRAIT), PORTRAIT)).toEqual(custom);
  });

  it('Reset crop returns Free + full oriented bounds', () => {
    const oriented = orientedSize(PORTRAIT, 90);
    expect(resetCropState(oriented)).toEqual({
      preset: 'free',
      crop: { x: 0, y: 0, width: 1544, height: 736 },
    });
  });
});

describe('resetCropState', () => {
  it('resets preset to free and crop to full oriented bounds', () => {
    expect(resetCropState({ width: 1544, height: 736 })).toEqual({
      preset: 'free',
      crop: { x: 0, y: 0, width: 1544, height: 736 },
    });
    expect(resetCropState(orientedSize(BOUNDS, 90))).toEqual({
      preset: 'free',
      crop: { x: 0, y: 0, width: 800, height: 1000 },
    });
  });
});

describe('isFullCrop', () => {
  it('detects the full-frame crop', () => {
    expect(isFullCrop(fullCrop(BOUNDS), BOUNDS)).toBe(true);
    expect(isFullCrop({ x: 1, y: 0, width: 999, height: 800 }, BOUNDS)).toBe(false);
  });
});
