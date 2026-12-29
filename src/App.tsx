import { useCallback, useEffect, useRef, useState } from 'react';
import Dropzone from './components/Dropzone';
import PreviewCanvas, { type ViewMode } from './components/PreviewCanvas';
import Toolbar from './components/Toolbar';
import TransformControls from './components/TransformControls';
import {
  IDENTITY_TRANSFORM,
  clampCropToOriented,
  flipCropHorizontal,
  flipCropVertical,
  fullCrop,
  largestCenteredCrop,
  orientedSize,
  resetCropState,
  rotateBy,
  rotateCropBy,
  type AspectRatioPreset,
  type CropRect,
  type ImageSize,
  type TransformState,
} from './lib/crop';
import {
  buildOutputFilename,
  clampQuality,
  renderCutoutToBlob,
  type OutputFormat,
} from './lib/export';
import { removeImageBackground, type NormalizedProgress } from './lib/removeBackground';
import { validateImageFile } from './lib/validation';
import './styles/tokens.css';
import './styles/app.css';

type AppState =
  | { kind: 'idle' }
  | { kind: 'processing'; originalUrl: string; originalFile: File; progress: NormalizedProgress }
  | {
      kind: 'ready';
      originalUrl: string;
      originalFile: File;
      cutoutUrl: string;
      cutoutSize: number;
      naturalSize: ImageSize;
    }
  | { kind: 'error'; message: string };

function loadDimensions(url: string): Promise<ImageSize> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = url;
  });
}

export default function App() {
  const [state, setState] = useState<AppState>({ kind: 'idle' });
  const [view, setView] = useState<ViewMode>('split');
  const [backgroundColor, setBackgroundColor] = useState<string | null>(null);
  const [format, setFormat] = useState<OutputFormat>('png');
  const [quality, setQuality] = useState(0.9);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [transform, setTransform] = useState<TransformState>(IDENTITY_TRANSFORM);
  const [aspectPreset, setAspectPreset] = useState<AspectRatioPreset>('free');
  const [crop, setCrop] = useState<CropRect | null>(null);

  const requestIdRef = useRef(0);
  const originalUrlRef = useRef<string | null>(null);
  const cutoutUrlRef = useRef<string | null>(null);

  const revokeRef = useCallback((ref: React.MutableRefObject<string | null>) => {
    if (ref.current) {
      URL.revokeObjectURL(ref.current);
      ref.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    requestIdRef.current += 1;
    revokeRef(originalUrlRef);
    revokeRef(cutoutUrlRef);
    setState({ kind: 'idle' });
    setView('split');
    setBackgroundColor(null);
    setFormat('png');
    setQuality(0.9);
    setExportError(null);
    setIsExporting(false);
    setTransform(IDENTITY_TRANSFORM);
    setAspectPreset('free');
    setCrop(null);
  }, [revokeRef]);

  useEffect(() => {
    document.title = 'plinth';
    return () => {
      revokeRef(originalUrlRef);
      revokeRef(cutoutUrlRef);
    };
  }, [revokeRef]);

  const handleFile = useCallback(
    async (file: File) => {
      const validation = validateImageFile(file);
      if (!validation.ok) {
        setState({ kind: 'error', message: validation.error });
        return;
      }

      const requestId = ++requestIdRef.current;
      revokeRef(originalUrlRef);
      revokeRef(cutoutUrlRef);
      setExportError(null);
      setTransform(IDENTITY_TRANSFORM);
      setAspectPreset('free');
      setCrop(null);

      const originalUrl = URL.createObjectURL(file);
      originalUrlRef.current = originalUrl;
      setState({
        kind: 'processing',
        originalUrl,
        originalFile: file,
        progress: { stage: 'Preparing', percent: 0 },
      });

      try {
        const blob = await removeImageBackground(file, (progress) => {
          if (requestIdRef.current !== requestId) return;
          setState((prev) =>
            prev.kind === 'processing'
              ? { ...prev, progress }
              : prev,
          );
        });
        if (requestIdRef.current !== requestId) return;

        const cutoutUrl = URL.createObjectURL(blob);
        cutoutUrlRef.current = cutoutUrl;
        const naturalSize = await loadDimensions(cutoutUrl);
        if (requestIdRef.current !== requestId) {
          URL.revokeObjectURL(cutoutUrl);
          return;
        }
        setState({
          kind: 'ready',
          originalUrl,
          originalFile: file,
          cutoutUrl,
          cutoutSize: blob.size,
          naturalSize,
        });
        setCrop(fullCrop(naturalSize));
        setView('split');
      } catch {
        if (requestIdRef.current !== requestId) return;
        setState({
          kind: 'error',
          message: 'Background removal failed. Try a different image or a smaller file.',
        });
      }
    },
    [revokeRef],
  );

  const oriented =
    state.kind === 'ready' ? orientedSize(state.naturalSize, transform.rotation) : null;
  const effectiveCrop: CropRect | null =
    state.kind === 'ready' && crop && oriented
      ? clampCropToOriented(crop, state.naturalSize, transform.rotation, aspectPreset)
      : null;

  const handleRotate = useCallback(
    (delta: number) => {
      setTransform((prev) => ({ ...prev, rotation: rotateBy(prev.rotation, delta) }));
      if (state.kind === 'ready') {
        const prevOriented = orientedSize(state.naturalSize, transform.rotation);
        const nextRotation = rotateBy(transform.rotation, delta);
        setCrop((current) => {
          const base = current ?? fullCrop(prevOriented);
          const rotated = rotateCropBy(base, prevOriented, delta);
          return clampCropToOriented(rotated, state.naturalSize, nextRotation, aspectPreset);
        });
      }
    },
    [state, aspectPreset, transform.rotation],
  );

  const handleFlipHorizontal = useCallback(() => {
    setTransform((prev) => ({ ...prev, flipHorizontal: !prev.flipHorizontal }));
    if (state.kind !== 'ready') return;
    const bounds = orientedSize(state.naturalSize, transform.rotation);
    setCrop((current) => flipCropHorizontal(current ?? fullCrop(bounds), bounds));
  }, [state, transform.rotation]);

  const handleFlipVertical = useCallback(() => {
    setTransform((prev) => ({ ...prev, flipVertical: !prev.flipVertical }));
    if (state.kind !== 'ready') return;
    const bounds = orientedSize(state.naturalSize, transform.rotation);
    setCrop((current) => flipCropVertical(current ?? fullCrop(bounds), bounds));
  }, [state, transform.rotation]);

  const handleAspectPreset = useCallback(
    (preset: AspectRatioPreset) => {
      setAspectPreset(preset);
      if (state.kind !== 'ready') return;
      const bounds = orientedSize(state.naturalSize, transform.rotation);
      setCrop(largestCenteredCrop(bounds, preset));
    },
    [state, transform.rotation],
  );

  const handleResetCrop = useCallback(() => {
    if (state.kind !== 'ready') return;
    const bounds = orientedSize(state.naturalSize, transform.rotation);
    const next = resetCropState(bounds);
    setAspectPreset(next.preset);
    setCrop(next.crop);
  }, [state, transform.rotation]);

  const handleResetTransform = useCallback(() => {
    setTransform(IDENTITY_TRANSFORM);
    if (state.kind === 'ready') {
      setCrop(fullCrop(state.naturalSize));
      setAspectPreset('free');
    }
  }, [state]);

  const handleDownload = useCallback(async () => {
    if (state.kind !== 'ready' || !effectiveCrop) return;
    setIsExporting(true);
    setExportError(null);
    try {
      const blob = await renderCutoutToBlob(state.cutoutUrl, {
        format,
        quality: clampQuality(quality),
        backgroundColor,
        transform,
        crop: effectiveCrop,
      });
      const filename = buildOutputFilename(state.originalFile.name, format);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch {
      setExportError('Export failed. Please try again.');
    } finally {
      setIsExporting(false);
    }
  }, [state, format, quality, backgroundColor, transform, effectiveCrop]);

  return (
    <div className="app-shell">
      <header className="app-header">
        <div>
          <div className="wordmark">plinth</div>
          <div className="header-subtitle">
            Client-side background removal. Files stay on your device.
          </div>
        </div>
        <span className="privacy-tag">local only</span>
      </header>

      <main className="app-main">
        {state.kind === 'idle' && <Dropzone onFile={handleFile} />}

        {state.kind === 'error' && (
          <>
            <div className="error-banner" role="alert" aria-live="polite">
              <span>{state.message}</span>
              <button type="button" className="btn" onClick={reset}>
                Try again
              </button>
            </div>
            <Dropzone onFile={handleFile} />
          </>
        )}

        {state.kind === 'processing' && (
          <div className="processing-panel">
            <div className="processing-preview">
              <img src={state.originalUrl} alt={`Original image: ${state.originalFile.name}`} />
            </div>
            <div aria-live="polite">
              <div className="progress-row">
                <span>{state.progress.stage}</span>
                <div
                  className="progress-track"
                  role="progressbar"
                  aria-valuenow={state.progress.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${state.progress.stage} ${state.progress.percent}%`}
                >
                  <div className="progress-bar" style={{ width: `${state.progress.percent}%` }} />
                </div>
                <span className="progress-pct">{state.progress.percent}%</span>
              </div>
            </div>
            <div>
              <button type="button" className="btn" onClick={reset}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {state.kind === 'ready' && oriented && effectiveCrop && (
          <div className="preview-panel">
            <div className="view-toggle" role="group" aria-label="Preview view">
              <button type="button" aria-pressed={view === 'split'} onClick={() => setView('split')}>
                Split
              </button>
              <button type="button" aria-pressed={view === 'cutout'} onClick={() => setView('cutout')}>
                Cutout
              </button>
              <button type="button" aria-pressed={view === 'original'} onClick={() => setView('original')}>
                Original
              </button>
            </div>
            <PreviewCanvas
              originalUrl={state.originalUrl}
              cutoutUrl={state.cutoutUrl}
              view={view}
              backgroundColor={backgroundColor}
              originalName={state.originalFile.name}
              originalSize={state.originalFile.size}
              cutoutSize={state.cutoutSize}
              naturalSize={oriented}
              transform={transform}
              crop={effectiveCrop}
              aspectPreset={aspectPreset}
              onCropChange={setCrop}
              interactable
            />
            <TransformControls
              transform={transform}
              onRotateLeft={() => handleRotate(-90)}
              onRotateRight={() => handleRotate(90)}
              onFlipHorizontal={handleFlipHorizontal}
              onFlipVertical={handleFlipVertical}
              onResetTransform={handleResetTransform}
              aspectPreset={aspectPreset}
              onAspectPresetChange={handleAspectPreset}
              onResetCrop={handleResetCrop}
            />
            {exportError && (
              <div className="error-banner" role="alert" aria-live="polite">
                <span>{exportError}</span>
              </div>
            )}
            <Toolbar
              backgroundColor={backgroundColor}
              onBackgroundColorChange={setBackgroundColor}
              format={format}
              onFormatChange={setFormat}
              quality={quality}
              onQualityChange={setQuality}
              onDownload={handleDownload}
              onReset={reset}
              isExporting={isExporting}
            />
          </div>
        )}
      </main>
    </div>
  );
}
