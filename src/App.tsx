import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Dropzone from './components/Dropzone';
import ObjectPicker from './components/ObjectPicker';
import PreviewCanvas, { type ViewMode } from './components/PreviewCanvas';
import Toolbar from './components/Toolbar';
import TransformControls from './components/TransformControls';
import ThemeToggle from './components/ThemeToggle';
import {
  IDENTITY_TRANSFORM,
  clampCropToOriented,
  flipCropHorizontal,
  flipCropVertical,
  fullCrop,
  largestCenteredCrop,
  orientedSize,
  rotateBy,
  rotateCropBy,
  rotateTransformBy,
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
import { getRemovalModel, REMOVAL_MODELS, type RemovalMode } from './lib/removalModels';
import { applyObjectSelection, type ObjectSelection } from './lib/objectSelection';
import { validateImageFile } from './lib/validation';
import { loadLanguage, saveLanguage, translate, type Message, type Params } from './lib/i18n';
import './styles/tokens.css';
import './styles/app.css';

type AppState =
  | { kind: 'idle' }
  | { kind: 'selecting'; originalUrl: string; originalFile: File }
  | { kind: 'processing'; originalUrl: string; originalFile: File; progress: NormalizedProgress }
  | {
      kind: 'ready';
      originalUrl: string;
      originalFile: File;
      cutoutUrl: string;
      cutoutSize: number;
      naturalSize: ImageSize;
      selection: ObjectSelection | null;
    }
  | { kind: 'error'; message: Message; params?: Params; originalFile?: File; selection?: ObjectSelection | null };

function loadDimensions(url: string): Promise<ImageSize> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => resolve({ width: 0, height: 0 });
    img.src = url;
  });
}

export default function App() {
  const [language, setLanguage] = useState(loadLanguage);
  const t = translate(language);
  useEffect(() => {
    document.documentElement.lang = language;
    saveLanguage(language);
  }, [language]);
  const [state, setState] = useState<AppState>({ kind: 'idle' });
  const [mode, setMode] = useState<RemovalMode>('standard');
  const activeModel = getRemovalModel(mode);
  const [view, setView] = useState<ViewMode>('split');
  const [backgroundColor, setBackgroundColor] = useState<string | null>(null);
  const [format, setFormat] = useState<OutputFormat>('png');
  const [quality, setQuality] = useState(0.9);
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<Message | null>(null);
  const [transform, setTransform] = useState<TransformState>(IDENTITY_TRANSFORM);
  const [aspectPreset, setAspectPreset] = useState<AspectRatioPreset | null>(null);
  const [crop, setCrop] = useState<CropRect | null>(null);

  const requestIdRef = useRef(0);
  const removalRef = useRef<AbortController | null>(null);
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
    removalRef.current?.abort();
    removalRef.current = null;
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
    setAspectPreset(null);
    setCrop(null);
  }, [revokeRef]);

  useEffect(() => {
    document.title = 'plinth';
    return () => {
      requestIdRef.current += 1;
      removalRef.current?.abort();
      revokeRef(originalUrlRef);
      revokeRef(cutoutUrlRef);
    };
  }, [revokeRef]);

  const processFile = useCallback(
    async (file: File, removalMode: RemovalMode, keepEdits = false, selection: ObjectSelection | null = null) => {
      const validation = validateImageFile(file);
      if (!validation.ok) {
        setState({ kind: 'error', message: validation.error, params: validation.params });
        return;
      }

      const requestId = ++requestIdRef.current;
      removalRef.current?.abort();
      const removal = new AbortController();
      removalRef.current = removal;
      revokeRef(originalUrlRef);
      revokeRef(cutoutUrlRef);
      setExportError(null);
      if (!keepEdits) {
        setTransform(IDENTITY_TRANSFORM);
        setAspectPreset(null);
        setCrop(null);
      }

      const originalUrl = URL.createObjectURL(file);
      originalUrlRef.current = originalUrl;
      setState({
        kind: 'processing',
        originalUrl,
        originalFile: file,
        progress: { stage: 'Preparing image', percent: null },
      });

      try {
        const cutout = await removeImageBackground(file, (progress) => {
          if (requestIdRef.current !== requestId) return;
          const updateProgress = () => setState((prev) =>
            prev.kind === 'processing'
              ? { ...prev, progress }
              : prev,
          );
          // Commit the inference milestone before the engine starts CPU-heavy work.
          if (progress.stage === 'Removing background') flushSync(updateProgress);
          else updateProgress();
        }, removalMode, removal.signal);
        if (requestIdRef.current !== requestId) return;
        if (selection) setState((prev) => prev.kind === 'processing'
          ? { ...prev, progress: { stage: 'Applying object selection', percent: null } } : prev);
        const blob = selection ? await applyObjectSelection(cutout, selection) : cutout;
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
          selection,
        });
        setView('split');
      } catch {
        if (requestIdRef.current !== requestId) return;
        setState({
          kind: 'error',
          message: removalMode === 'standard'
            ? 'Background removal failed. Try a different image or a smaller file.'
            : '{model} failed. Choose IMG.LY - IS-Net FP16 to retry this image.',
          params: { model: getRemovalModel(removalMode).label },
          originalFile: file,
          selection,
        });
      } finally {
        if (removalRef.current === removal) removalRef.current = null;
      }
    },
    [revokeRef],
  );

  function handleFile(file: File) {
    const validation = validateImageFile(file);
    if (!validation.ok) {
      reset();
      setState({ kind: 'error', message: validation.error, params: validation.params });
      return;
    }
    reset();
    const originalUrl = URL.createObjectURL(file);
    originalUrlRef.current = originalUrl;
    setState({ kind: 'selecting', originalUrl, originalFile: file });
  }

  function chooseMode(next: RemovalMode) {
    if (next === mode || state.kind === 'processing') return;
    setMode(next);
    if ((state.kind === 'ready' || state.kind === 'error') && state.originalFile) {
      void processFile(state.originalFile, next, true, state.selection);
    }
  }

  const oriented =
    state.kind === 'ready' ? orientedSize(state.naturalSize, transform.rotation) : null;
  const effectiveCrop: CropRect | null =
    state.kind === 'ready' && crop && oriented && aspectPreset
      ? clampCropToOriented(crop, state.naturalSize, transform.rotation, aspectPreset)
      : null;

  const handleRotate = useCallback(
    (delta: number) => {
      setTransform((prev) => rotateTransformBy(prev, delta));
      if (state.kind === 'ready' && aspectPreset) {
        const prevOriented = orientedSize(state.naturalSize, transform.rotation);
        const nextRotation = rotateBy(transform.rotation, delta);
        setCrop((current) => {
          if (!current) return null;
          const rotated = rotateCropBy(current, prevOriented, delta);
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
    setCrop((current) => current ? flipCropHorizontal(current, bounds) : null);
  }, [state, transform.rotation]);

  const handleFlipVertical = useCallback(() => {
    setTransform((prev) => ({ ...prev, flipVertical: !prev.flipVertical }));
    if (state.kind !== 'ready') return;
    const bounds = orientedSize(state.naturalSize, transform.rotation);
    setCrop((current) => current ? flipCropVertical(current, bounds) : null);
  }, [state, transform.rotation]);

  const handleAspectPreset = useCallback(
    (preset: AspectRatioPreset | null) => {
      setAspectPreset(preset);
      if (state.kind !== 'ready') return;
      const bounds = orientedSize(state.naturalSize, transform.rotation);
      setCrop(preset ? largestCenteredCrop(bounds, preset) : null);
    },
    [state, transform.rotation],
  );

  const handleResetTransform = useCallback(() => {
    setTransform(IDENTITY_TRANSFORM);
    setCrop(null);
    setAspectPreset(null);
  }, []);

  const handleDownload = useCallback(async () => {
    if (state.kind !== 'ready') return;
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
            {t('Client-side background removal. Files stay on your device.')}
          </div>
        </div>
        <div className="header-actions">
          <span className="privacy-tag">{t('local only')}</span>
          <div className="segments language-toggle" role="group" aria-label={t('Language')}>
            <button type="button" lang="id" aria-label="Bahasa Indonesia" aria-pressed={language === 'id'} onClick={() => setLanguage('id')}>ID</button>
            <button type="button" lang="en" aria-label="English" aria-pressed={language === 'en'} onClick={() => setLanguage('en')}>EN</button>
          </div>
          <ThemeToggle t={t} />
        </div>
      </header>

      <main className="app-main">
        {state.kind !== 'processing' && (
          <div className={state.kind === 'ready' ? 'workspace workspace--ready' : 'workspace'}>
            <div className="removal-mode">
              <label className="toolbar-label" htmlFor="removal-mode">{t('Removal model')}</label>
              <select
                id="removal-mode"
                value={mode}
                aria-describedby="removal-mode-hint"
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  const next = REMOVAL_MODELS.find((model) => model.mode === value);
                  if (next) chooseMode(next.mode);
                }}
              >
                {REMOVAL_MODELS.map(({ mode: value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
              <span id="removal-mode-hint">
                {t(activeModel.use)} {t('Model download: ~{size} MB on first use.', { size: activeModel.sizeMb })}
              </span>
            </div>
          {state.kind === 'idle' && <Dropzone t={t} onFile={handleFile} />}

          {state.kind === 'selecting' && (
            <ObjectPicker t={t} url={state.originalUrl} name={state.originalFile.name}
              onApply={(selection) => void processFile(state.originalFile, mode, false, selection)}
              onCancel={reset} onImageError={() => {
                revokeRef(originalUrlRef);
                setState({ kind: 'error', message: 'That file could not be read. Try a different image.' });
              }} />
          )}

          {state.kind === 'error' && (
            <>
              <div className="error-banner" role="alert" aria-live="polite">
                <span>{t(state.message, state.params)}</span>
                <button type="button" className="btn" onClick={reset}>
                  {t('Try again')}
                </button>
              </div>
              <Dropzone t={t} onFile={handleFile} />
            </>
          )}

          {state.kind === 'ready' && oriented && (
            <div className="preview-panel">
              <div className="view-toggle" role="group" aria-label={t('Preview view')}>
                <button type="button" aria-pressed={view === 'split'} onClick={() => setView('split')}>{t('Compare')}</button>
                <button type="button" aria-pressed={view === 'cutout'} onClick={() => setView('cutout')}>{t('Cutout')}</button>
                <button type="button" aria-pressed={view === 'original'} onClick={() => setView('original')}>{t('Original')}</button>
              </div>
              <PreviewCanvas
                t={t}
                originalUrl={state.originalUrl}
                cutoutUrl={state.cutoutUrl}
                view={view}
                backgroundColor={backgroundColor}
                originalName={state.originalFile.name}
                originalSize={state.originalFile.size}
                cutoutSize={state.cutoutSize}
                naturalSize={oriented}
                transform={transform}
                crop={effectiveCrop ?? fullCrop(oriented)}
                aspectPreset={aspectPreset ?? 'free'}
                onCropChange={setCrop}
                interactable={effectiveCrop !== null}
              />
              <section className="workspace-edit" aria-label={t('Editing tools')}>
                <TransformControls
                  t={t}
                  transform={transform}
                  onRotateLeft={() => handleRotate(-90)}
                  onRotateRight={() => handleRotate(90)}
                  onFlipHorizontal={handleFlipHorizontal}
                  onFlipVertical={handleFlipVertical}
                  onResetTransform={handleResetTransform}
                  aspectPreset={aspectPreset}
                  onAspectPresetChange={handleAspectPreset}
                />
              </section>
              <section className="workspace-export" aria-label={t('Export settings')}>
                {exportError && (
                  <div className="error-banner" role="alert" aria-live="polite">{t(exportError)}</div>
                )}
                <Toolbar
                  t={t}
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
              </section>
            </div>
          )}
          </div>
        )}

        {state.kind === 'processing' && (
          <div className="processing-panel">
            <div className="processing-preview">
              <img src={state.originalUrl} alt={t('Original image: {name}', { name: state.originalFile.name })} />
            </div>
            <div>
              <div className="progress-row">
                <span id="processing-stage" role="status">{t(state.progress.stage)}</span>
                <div
                  className="progress-track"
                  data-indeterminate={state.progress.percent === null}
                  role="progressbar"
                  aria-valuenow={state.progress.percent ?? undefined}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-labelledby="processing-stage"
                >
                  <div className="progress-bar" style={state.progress.percent === null ? undefined : { width: `${state.progress.percent}%` }} />
                </div>
                {state.progress.percent !== null && <span className="progress-pct" aria-hidden="true">{state.progress.percent}%</span>}
              </div>
            </div>
            <div>
              <button type="button" className="btn" onClick={reset}>
                {t('Cancel')}
              </button>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
