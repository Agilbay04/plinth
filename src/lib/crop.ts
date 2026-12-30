export type Rotation = 0 | 90 | 180 | 270;

export type AspectRatioPreset = 'free' | '1:1' | '4:5' | '5:4' | '3:4' | '4:3' | '9:16' | '16:9';

export interface ImageSize {
  width: number;
  height: number;
}

export interface CropRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TransformState {
  rotation: Rotation;
  flipHorizontal: boolean;
  flipVertical: boolean;
}

export const IDENTITY_TRANSFORM: TransformState = {
  rotation: 0,
  flipHorizontal: false,
  flipVertical: false,
};

export const ASPECT_RATIOS: Record<Exclude<AspectRatioPreset, 'free'>, number> = {
  '1:1': 1,
  '4:5': 4 / 5,
  '5:4': 5 / 4,
  '3:4': 3 / 4,
  '4:3': 4 / 3,
  '9:16': 9 / 16,
  '16:9': 16 / 9,
};

export function normalizeRotation(degrees: number): Rotation {
  const normalized = ((Math.round(degrees) % 360) + 360) % 360;
  if (normalized === 0 || normalized === 90 || normalized === 180 || normalized === 270) {
    return normalized as Rotation;
  }
  return 0;
}

export function rotateBy(current: Rotation, delta: number): Rotation {
  return normalizeRotation(current + delta);
}

export function rotateTransformBy(current: TransformState, delta: number): TransformState {
  const rotation = rotateBy(current.rotation, delta);
  // Reflections already applied to the image rotate with it.
  return (rotation - current.rotation) % 180 !== 0
    ? { rotation, flipHorizontal: current.flipVertical, flipVertical: current.flipHorizontal }
    : { ...current, rotation };
}

export function orientedSize(size: ImageSize, rotation: Rotation): ImageSize {
  const rot = normalizeRotation(rotation);
  if (rot === 90 || rot === 270) {
    return { width: size.height, height: size.width };
  }
  return { width: size.width, height: size.height };
}

export interface ResetCropState {
  preset: AspectRatioPreset;
  crop: CropRect;
}

export function resetCropState(oriented: ImageSize): ResetCropState {
  return { preset: 'free', crop: fullCrop(oriented) };
}

export function fullCrop(size: ImageSize): CropRect {
  return { x: 0, y: 0, width: size.width, height: size.height };
}

const MIN_CROP_SIZE = 1;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clampCrop(rect: CropRect, bounds: ImageSize): CropRect {
  const maxW = Math.max(MIN_CROP_SIZE, Math.floor(bounds.width));
  const maxH = Math.max(MIN_CROP_SIZE, Math.floor(bounds.height));
  const width = clamp(Math.round(rect.width), MIN_CROP_SIZE, maxW);
  const height = clamp(Math.round(rect.height), MIN_CROP_SIZE, maxH);
  const x = clamp(Math.round(rect.x), 0, Math.max(0, maxW - width));
  const y = clamp(Math.round(rect.y), 0, Math.max(0, maxH - height));
  return { x, y, width, height };
}

export function fitCropToAspect(
  rect: CropRect,
  bounds: ImageSize,
  preset: AspectRatioPreset,
): CropRect {
  if (preset === 'free') return clampCrop(rect, bounds);
  const ratio = ASPECT_RATIOS[preset];
  const maxW = Math.floor(bounds.width);
  const maxH = Math.floor(bounds.height);
  let width = rect.width;
  let height = width / ratio;
  if (height > maxH) {
    height = maxH;
    width = height * ratio;
  }
  if (width > maxW) {
    width = maxW;
    height = width / ratio;
  }
  return clampCrop({ x: rect.x, y: rect.y, width, height }, bounds);
}

export function largestCenteredCrop(bounds: ImageSize, preset: AspectRatioPreset): CropRect {
  if (preset === 'free') return fullCrop(bounds);
  const ratio = ASPECT_RATIOS[preset];
  let width = bounds.width;
  let height = width / ratio;
  if (height > bounds.height) {
    height = bounds.height;
    width = height * ratio;
  }
  const rect: CropRect = {
    x: Math.round((bounds.width - width) / 2),
    y: Math.round((bounds.height - height) / 2),
    width: Math.round(width),
    height: Math.round(height),
  };
  return clampCrop(rect, bounds);
}

export function moveCrop(rect: CropRect, dx: number, dy: number, bounds: ImageSize): CropRect {
  return clampCrop({ ...rect, x: rect.x + dx, y: rect.y + dy }, bounds);
}

export type CropHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export function resizeCrop(
  rect: CropRect,
  handle: CropHandle,
  dx: number,
  dy: number,
  bounds: ImageSize,
  preset: AspectRatioPreset,
): CropRect {
  let { x, y, width, height } = rect;
  const right = x + width;
  const bottom = y + height;

  const adjustsLeft = handle.includes('w');
  const adjustsRight = handle.includes('e');
  const adjustsTop = handle.includes('n');
  const adjustsBottom = handle.includes('s');

  if (adjustsLeft) x += dx;
  if (adjustsRight) width += dx;
  if (adjustsTop) y += dy;
  if (adjustsBottom) height += dy;

  if (adjustsLeft && adjustsRight) width = right - x;
  if (adjustsTop && adjustsBottom) height = bottom - y;
  if (adjustsLeft) width = right - x;
  if (adjustsTop) height = bottom - y;

  let next: CropRect = { x, y, width, height };

  if (preset !== 'free') {
    const ratio = ASPECT_RATIOS[preset];
    const isCorner = handle.length === 2;
    if (isCorner) {
      if (Math.abs(width) / ratio >= Math.abs(height)) {
        height = width / ratio;
      } else {
        width = height * ratio;
      }
      if (adjustsLeft) x = right - width;
      if (adjustsTop) y = bottom - height;
    } else if (adjustsRight || adjustsLeft) {
      height = width / ratio;
      if (adjustsTop) y = bottom - height;
      if (adjustsLeft) x = right - width;
      // Keep vertical center anchored for pure horizontal edge drags.
      if (!adjustsTop && !adjustsBottom) y = rect.y + (rect.height - height) / 2;
    } else {
      width = height * ratio;
      if (adjustsLeft) x = right - width;
      if (!adjustsLeft && !adjustsRight) x = rect.x + (rect.width - width) / 2;
    }
    next = { x, y, width, height };
  }

  next = clampCrop(next, bounds);

  if (preset !== 'free') {
    return fitCropToAspect(next, bounds, preset);
  }
  return next;
}

export function rotateCropCw(rect: CropRect, prev: ImageSize): CropRect {
  return clampCrop(
    {
      x: prev.height - (rect.y + rect.height),
      y: rect.x,
      width: rect.height,
      height: rect.width,
    },
    { width: prev.height, height: prev.width },
  );
}

export function rotateCropCcw(rect: CropRect, prev: ImageSize): CropRect {
  return clampCrop(
    {
      x: rect.y,
      y: prev.width - (rect.x + rect.width),
      width: rect.height,
      height: rect.width,
    },
    { width: prev.height, height: prev.width },
  );
}

export function rotateCrop180(rect: CropRect, prev: ImageSize): CropRect {
  return clampCrop(
    {
      x: prev.width - (rect.x + rect.width),
      y: prev.height - (rect.y + rect.height),
      width: rect.width,
      height: rect.height,
    },
    prev,
  );
}

export function rotateCropBy(
  rect: CropRect,
  prevOriented: ImageSize,
  delta: number,
): CropRect {
  const d = normalizeRotation(delta);
  if (d === 90) return rotateCropCw(rect, prevOriented);
  if (d === 270) return rotateCropCcw(rect, prevOriented);
  if (d === 180) return rotateCrop180(rect, prevOriented);
  return clampCrop(rect, prevOriented);
}

export function flipCropHorizontal(rect: CropRect, oriented: ImageSize): CropRect {
  return clampCrop(
    {
      x: oriented.width - (rect.x + rect.width),
      y: rect.y,
      width: rect.width,
      height: rect.height,
    },
    oriented,
  );
}

export function flipCropVertical(rect: CropRect, oriented: ImageSize): CropRect {
  return clampCrop(
    {
      x: rect.x,
      y: oriented.height - (rect.y + rect.height),
      width: rect.width,
      height: rect.height,
    },
    oriented,
  );
}

export function clampCropToOriented(
  rect: CropRect,
  naturalSize: ImageSize,
  rotation: Rotation,
  preset: AspectRatioPreset,
): CropRect {
  const oriented = orientedSize(naturalSize, rotation);
  return fitCropToAspect(clampCrop(rect, oriented), oriented, preset);
}

export function displayToNaturalRect(
  rect: CropRect,
  displaySize: ImageSize,
  naturalSize: ImageSize,
): CropRect {
  if (displaySize.width <= 0 || displaySize.height <= 0) return { ...rect };
  const scaleX = naturalSize.width / displaySize.width;
  const scaleY = naturalSize.height / displaySize.height;
  return clampCrop(
    {
      x: Math.round(rect.x * scaleX),
      y: Math.round(rect.y * scaleY),
      width: Math.round(rect.width * scaleX),
      height: Math.round(rect.height * scaleY),
    },
    naturalSize,
  );
}

export function naturalToDisplayRect(
  rect: CropRect,
  displaySize: ImageSize,
  naturalSize: ImageSize,
): CropRect {
  if (naturalSize.width <= 0 || naturalSize.height <= 0) return { ...rect };
  const scaleX = displaySize.width / naturalSize.width;
  const scaleY = displaySize.height / naturalSize.height;
  return {
    x: rect.x * scaleX,
    y: rect.y * scaleY,
    width: rect.width * scaleX,
    height: rect.height * scaleY,
  };
}

export function containFit(container: ImageSize, natural: ImageSize): ImageSize {
  if (
    container.width <= 0 ||
    container.height <= 0 ||
    natural.width <= 0 ||
    natural.height <= 0
  ) {
    return { width: 0, height: 0 };
  }
  const scale = Math.min(
    container.width / natural.width,
    container.height / natural.height,
  );
  return {
    width: Math.max(1, Math.floor(natural.width * scale)),
    height: Math.max(1, Math.floor(natural.height * scale)),
  };
}

export function croppedSize(crop: CropRect): ImageSize {
  return { width: crop.width, height: crop.height };
}

export function isFullCrop(crop: CropRect, bounds: ImageSize): boolean {
  return (
    crop.x === 0 &&
    crop.y === 0 &&
    crop.width === Math.floor(bounds.width) &&
    crop.height === Math.floor(bounds.height)
  );
}
