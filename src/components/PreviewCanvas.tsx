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
  const cutoutCellRef = useRef<HTMLDivElement>(null);
  const originalCellRef = useRef<HTMLDivElement>(null);
  const [cutoutFit, setCutoutFit] = useState<ImageSize>({ width: 0, height: 0 });
  const [originalFit, setOriginalFit] = useState<ImageSize>({ width: 0, height: 0 });

  useEffect(() => {
    dragRef.current = null;
  }, [transform.rotation, transform.flipHorizontal, transform.flipVertical]);

  useEffect(() => {
    const observe = (
      ref: React.RefObject<HTMLDivElement | null>,
      setFit: React.Dispatch<React.SetStateAction<ImageSize>>,
    ) => {
      const el = ref.current;
      if (!el || typeof ResizeObserver === 'undefined') return undefined;
      const update = () => {
        const rect = el.getBoundingClientRect();
        setFit((prev) => {
          const next = containFit({ width: rect.width, height: rect.height }, naturalSize);
          return next.width === prev.width && next.height === prev.height ? prev : next;
        });
      };
      update();
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return ro;
    };
    const ro1 = observe(cutoutCellRef, setCutoutFit);
    const ro2 = observe(originalCellRef, setOriginalFit);
    return () => {
      ro1?.disconnect();
      ro2?.disconnect();
    };
  }, [view, naturalSize.width, naturalSize.height]);

  const showCropOnCutout = interactable && view !== 'original';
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
      aria-label={enabled ? 'Crop area. Drag to move, drag handles to resize.' : undefined}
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

  return (
    <div className="preview-canvas">
      <div className="preview-body" style={{ '--preview-ratio': naturalSize.width / naturalSize.height } as React.CSSProperties}>
        {view !== 'cutout' && (
          <div
            ref={originalCellRef}
            className={`preview-cell${view === 'original' ? ' preview-cell--single' : ''}`}
          >
            <div className="preview-stage">
              <div
                className="preview-frame"
                style={
                  originalFit.width > 0
                    ? { '--fit-width': `${originalFit.width}px`, '--fit-height': `${originalFit.height}px` } as React.CSSProperties
                    : undefined
                }
              >
                <img src={orientedOriginalUrl} alt={`Original image: ${originalName}`} />
              </div>
            </div>
          </div>
        )}
        {view !== 'original' && (
          <div
            ref={cutoutCellRef}
            className={`preview-cell${view === 'cutout' ? ' preview-cell--single' : ''}`}
          >
            <div className="preview-stage">
              <div
                className={`preview-frame${backgroundColor ? '' : ' checkerboard'}`}
                style={{
                  ...(cutoutFit.width > 0
                    ? { '--fit-width': `${cutoutFit.width}px`, '--fit-height': `${cutoutFit.height}px` } as React.CSSProperties
                    : {}),
                  ...(backgroundColor ? { backgroundColor } : {}),
                }}
              >
                <img
                  src={orientedCutoutUrl}
                  alt={`Cutout with background removed: ${originalName}`}
                />
                {showCropOnCutout && renderCropBox(true)}
              </div>
            </div>
          </div>
        )}
      </div>
      <div className="preview-footer" aria-live="polite">
        <span>
          {finalWidth} × {finalHeight} · {formatBytes(originalSize)} → {formatBytes(cutoutSize)}
          {transform.rotation !== 0 ? ` · rotated ${transform.rotation}°` : ''}
        </span>
        <span>{originalName}</span>
      </div>
    </div>
  );
}
