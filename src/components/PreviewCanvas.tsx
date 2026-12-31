import type { Translate } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import {
  containFit,
  displayToNaturalRect,
  moveCrop,
  resizeCrop,
  type AspectRatioPreset,
  type CropHandle,
  type CropRect,
  type ImageSize,
  type TransformState,
} from '../lib/crop';
import { renderOrientedPreviewUrl } from '../lib/export';
import { formatBytes } from '../lib/validation';

export type ViewMode = 'split' | 'cutout' | 'original';

interface PreviewCanvasProps {
  t: Translate;
  originalUrl: string;
  cutoutUrl: string;
  view: ViewMode;
  backgroundColor: string | null;
  originalName: string;
  originalSize: number;
  cutoutSize: number;
  naturalSize: ImageSize;
  transform: TransformState;
  crop: CropRect;
  aspectPreset: AspectRatioPreset;
  onCropChange: (crop: CropRect) => void;
  interactable: boolean;
}

const HANDLES: { id: CropHandle; className: string }[] = [
  { id: 'nw', className: 'crop-handle--nw' },
  { id: 'n', className: 'crop-handle--n' },
  { id: 'ne', className: 'crop-handle--ne' },
  { id: 'e', className: 'crop-handle--e' },
  { id: 'se', className: 'crop-handle--se' },
  { id: 's', className: 'crop-handle--s' },
  { id: 'sw', className: 'crop-handle--sw' },
  { id: 'w', className: 'crop-handle--w' },
];

type DragMode =
  | { kind: 'move'; startX: number; startY: number; startCrop: CropRect; stageWidth: number; stageHeight: number }
  | {
      kind: 'resize';
      handle: CropHandle;
      startX: number;
      startY: number;
      startCrop: CropRect;
      stageWidth: number;
      stageHeight: number;
    };

function useOrientedPreviewUrl(
  sourceUrl: string,
  transform: TransformState,
): string {
  const [url, setUrl] = useState(sourceUrl);
  const { rotation, flipHorizontal, flipVertical } = transform;

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    const isIdentity = rotation === 0 && !flipHorizontal && !flipVertical;
    if (isIdentity) {
      setUrl(sourceUrl);
      return undefined;
    }
    renderOrientedPreviewUrl(sourceUrl, { rotation, flipHorizontal, flipVertical })
      .then((next) => {
        if (cancelled) {
          URL.revokeObjectURL(next);
          return;
        }
        objectUrl = next;
        setUrl(next);
      })
      .catch(() => {
        if (!cancelled) setUrl(sourceUrl);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [sourceUrl, rotation, flipHorizontal, flipVertical]);

  return url;
}

export default function PreviewCanvas({
  t,
  originalUrl,
  cutoutUrl,
  view,
  backgroundColor,
  originalName,
  originalSize,
  cutoutSize,
  naturalSize,
  transform,
  crop,
  aspectPreset,
  onCropChange,
  interactable,
}: PreviewCanvasProps) {
  const dragRef = useRef<DragMode | null>(null);
  const cellRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<ImageSize>({ width: 0, height: 0 });
  const [divider, setDivider] = useState(50);
  const [magnify, setMagnify] = useState(false);
  const [point, setPoint] = useState({ x: 50, y: 50 });
  const { width, height } = naturalSize;

  useEffect(() => {
    dragRef.current = null;
  }, [transform.rotation, transform.flipHorizontal, transform.flipVertical]);

  useEffect(() => {
    const el = cellRef.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      setFit((prev) => {
        const next = containFit({ width: rect.width, height: rect.height }, { width, height });
        return next.width === prev.width && next.height === prev.height ? prev : next;
      });
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [width, height]);

  const showCropOnCutout = interactable && view !== 'original';
  const canMagnify = !interactable && view !== 'original';
  const showMagnifier = magnify && canMagnify;
  const orientedOriginalUrl = useOrientedPreviewUrl(originalUrl, transform);
  const orientedCutoutUrl = useOrientedPreviewUrl(cutoutUrl, transform);

  const handlePointerMove = (event: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dxDisplay = event.clientX - drag.startX;
    const dyDisplay = event.clientY - drag.startY;
    const stageSize: ImageSize = { width: drag.stageWidth, height: drag.stageHeight };
    if (stageSize.width <= 0 || stageSize.height <= 0) return;

    if (drag.kind === 'move') {
      const dxNatural = (dxDisplay * naturalSize.width) / stageSize.width;
      const dyNatural = (dyDisplay * naturalSize.height) / stageSize.height;
      onCropChange(moveCrop(drag.startCrop, dxNatural, dyNatural, naturalSize));
      return;
    }

    const startDisplay: CropRect = {
      x: (drag.startCrop.x * stageSize.width) / naturalSize.width,
      y: (drag.startCrop.y * stageSize.height) / naturalSize.height,
      width: (drag.startCrop.width * stageSize.width) / naturalSize.width,
      height: (drag.startCrop.height * stageSize.height) / naturalSize.height,
    };
    const resizedDisplay = resizeCrop(
      startDisplay,
      drag.handle,
      dxDisplay,
      dyDisplay,
      stageSize,
      aspectPreset,
    );
    onCropChange(displayToNaturalRect(resizedDisplay, stageSize, naturalSize));
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const stageSizeOf = (element: HTMLElement): ImageSize => {
    const frame = element.closest('.preview-frame') as HTMLElement | null;
    const rect = (frame ?? element).getBoundingClientRect();
    return { width: rect.width, height: rect.height };
  };

  const cropBoxStyle: React.CSSProperties =
    naturalSize.width > 0
      ? {
          left: `${(crop.x / naturalSize.width) * 100}%`,
          top: `${(crop.y / naturalSize.height) * 100}%`,
          width: `${(crop.width / naturalSize.width) * 100}%`,
          height: `${(crop.height / naturalSize.height) * 100}%`,
        }
      : { inset: 0 };

  const resizeHandlers = (handle: CropHandle): React.PointerEventHandler<HTMLSpanElement> =>
    (event) => {
      if (!interactable) return;
      event.preventDefault();
      event.stopPropagation();
      const stage = stageSizeOf(event.currentTarget);
      dragRef.current = {
        kind: 'resize',
        handle,
        startX: event.clientX,
        startY: event.clientY,
        startCrop: crop,
        stageWidth: stage.width,
        stageHeight: stage.height,
      };
      (event.target as HTMLElement).setPointerCapture?.(event.pointerId);
    };

  const renderCropBox = (enabled: boolean) => (
    <div
      className="crop-box"
      style={cropBoxStyle}
      onPointerDown={
        enabled
          ? (event) => {
              const stage = stageSizeOf(event.currentTarget);
              dragRef.current = {
                kind: 'move',
                startX: event.clientX,
                startY: event.clientY,
                startCrop: crop,
                stageWidth: stage.width,
                stageHeight: stage.height,
              };
              (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
            }
          : undefined
      }
      onPointerMove={enabled ? handlePointerMove : undefined}
      onPointerUp={enabled ? endDrag : undefined}
      onPointerCancel={enabled ? endDrag : undefined}
      role={enabled ? 'slider' : undefined}
      aria-label={enabled ? t('Crop area. Drag to move, drag handles to resize.') : undefined}
    >
      {enabled &&
        HANDLES.map(({ id, className }) => (
          <span
            key={id}
            className={`crop-handle ${className}`}
            data-handle={id}
            onPointerDown={resizeHandlers(id)}
            onPointerMove={handlePointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
          />
        ))}
    </div>
  );

  const finalWidth = crop.width;
  const finalHeight = crop.height;
  const clampPercent = (value: number) => Math.max(0, Math.min(100, value));
  const pointerPosition = (event: React.PointerEvent<HTMLElement>, frame: HTMLElement) => {
    const box = frame.getBoundingClientRect();
    return {
      x: clampPercent((event.clientX - box.left) * 100 / box.width),
      y: clampPercent((event.clientY - box.top) * 100 / box.height),
    };
  };
  const cutoutBackground = (view !== 'original' && backgroundColor) || undefined;

  return (
    <div className="preview-canvas">
      <div className="preview-body" style={{ '--preview-ratio': naturalSize.width / naturalSize.height } as React.CSSProperties}>
        <div ref={cellRef} className="preview-cell">
          <div className="preview-stage">
            <div
              className={`preview-frame${cutoutBackground ? '' : ' checkerboard'}${showMagnifier ? ' is-magnifying' : ''}`}
              style={{
                ...(fit.width > 0 ? { '--fit-width': `${fit.width}px`, '--fit-height': `${fit.height}px` } : {}),
                backgroundColor: cutoutBackground,
                '--divider': `${divider}%`,
              } as React.CSSProperties}
              role={showMagnifier ? 'group' : undefined}
              tabIndex={showMagnifier ? 0 : undefined}
              aria-label={showMagnifier ? t('Magnified cutout. Use arrow keys to move the lens.') : undefined}
              onPointerDown={showMagnifier ? (event) => {
                if (event.pointerType !== 'mouse') event.currentTarget.setPointerCapture(event.pointerId);
                setPoint(pointerPosition(event, event.currentTarget));
              } : undefined}
              onPointerMove={showMagnifier ? (event) => setPoint(pointerPosition(event, event.currentTarget)) : undefined}
              onKeyDown={showMagnifier ? (event) => {
                const dx = event.key === 'ArrowLeft' ? -5 : event.key === 'ArrowRight' ? 5 : 0;
                const dy = event.key === 'ArrowUp' ? -5 : event.key === 'ArrowDown' ? 5 : 0;
                if (!dx && !dy) return;
                event.preventDefault();
                setPoint((p) => ({ x: clampPercent(p.x + dx), y: clampPercent(p.y + dy) }));
              } : undefined}
            >
              {view !== 'original' && <img src={orientedCutoutUrl} alt={t('Cutout with background removed: {name}', { name: originalName })} />}
              {view !== 'cutout' && <img src={orientedOriginalUrl} alt={t('Original image: {name}', { name: originalName })}
                className={view === 'split' ? 'preview-original-layer checkerboard' : undefined} />}
              {view === 'split' && (
                <>
                  <span className="compare-label compare-label--original" aria-hidden="true">{t('Original')}</span>
                  <span className="compare-label compare-label--cutout" aria-hidden="true">{t('Cutout')}</span>
                  <div
                    className={`compare-divider${showMagnifier ? ' is-passive' : ''}${showCropOnCutout ? ' is-cropping' : ''}`}
                    role="slider"
                    tabIndex={0}
                    aria-label={t('Before and after')}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={divider}
                    aria-valuetext={t('{before}% original, {after}% cutout', { before: divider, after: 100 - divider })}
                    onKeyDown={(event) => {
                      const step = event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -5
                        : event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 5 : 0;
                      if (!step && event.key !== 'Home' && event.key !== 'End') return;
                      event.preventDefault();
                      event.stopPropagation();
                      setDivider((value) => event.key === 'Home' ? 0 : event.key === 'End' ? 100 : clampPercent(value + step));
                    }}
                    onPointerDown={(event) => {
                      if (event.button !== 0) return;
                      event.currentTarget.setPointerCapture(event.pointerId);
                    }}
                    onPointerMove={(event) => {
                      const frame = event.currentTarget.parentElement;
                      if (frame && event.currentTarget.hasPointerCapture(event.pointerId)) {
                        setDivider(Math.round(pointerPosition(event, frame).x));
                      }
                    }}
                  >
                    <span className="compare-thumb" aria-hidden="true">‹ ›</span>
                  </div>
                </>
              )}
              {showCropOnCutout && renderCropBox(true)}
              {showMagnifier && (
                <div className="preview-lens-clip" aria-hidden="true">
                  <div className={`preview-lens${cutoutBackground ? '' : ' checkerboard'}`} style={{
                    left: `${point.x}%`, top: `${point.y}%`, backgroundColor: cutoutBackground,
                  }}>
                    <img src={orientedCutoutUrl} alt="" style={{ transform: `translate(-${point.x}%, -${point.y}%)` }} />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="preview-footer" aria-live="polite">
        <span>
          {finalWidth} × {finalHeight} · {formatBytes(originalSize)} → {formatBytes(cutoutSize)}
          {transform.rotation !== 0 ? ` · ${t('rotated {angle}°', { angle: transform.rotation })}` : ''}
        </span>
        <span>{originalName}</span>
        <button type="button" className="btn btn-compact magnifier-button" disabled={!canMagnify}
          title={interactable ? t('Turn off crop to use the magnifier') : undefined}
          aria-label={t('Magnifier')} aria-pressed={showMagnifier} onClick={() => setMagnify((value) => !value)}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="10" cy="10" r="6" /><path d="m15 15 5 5M7 10h6m-3-3v6" />
          </svg>
          {t('Magnifier 2×')}
        </button>
      </div>
    </div>
  );
}
