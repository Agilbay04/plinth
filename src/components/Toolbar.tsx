import type { Translate } from '../lib/i18n';
import { clampQuality, type OutputFormat } from '../lib/export';

interface ToolbarProps {
  t: Translate;
  backgroundColor: string | null;
  onBackgroundColorChange: (value: string | null) => void;
  format: OutputFormat;
  onFormatChange: (format: OutputFormat) => void;
  quality: number;
  onQualityChange: (quality: number) => void;
  onDownload: () => void;
  onReset: () => void;
  isExporting: boolean;
}

const PRESETS = ['#FFFFFF', '#18181B', '#F4F4F5'] as const;

export default function Toolbar({
  t,
  backgroundColor,
  onBackgroundColorChange,
  format,
  onFormatChange,
  quality,
  onQualityChange,
  onDownload,
  onReset,
  isExporting,
}: ToolbarProps) {
  const customValue = backgroundColor && !PRESETS.includes(backgroundColor as (typeof PRESETS)[number])
    ? backgroundColor
    : '#2D6A4F';

  return (
    <div className="toolbar" aria-label={t('Export controls')}>
      <div className="toolbar-group">
        <span className="toolbar-label" id="bg-label">{t('Background')}</span>
        <div className="swatch-row" role="group" aria-labelledby="bg-label">
          <button
            type="button"
            className="btn"
            style={{ minHeight: 32, padding: '4px 10px' }}
            aria-pressed={backgroundColor === null}
            onClick={() => onBackgroundColorChange(null)}
          >
            {t('Transparent')}
          </button>
          {PRESETS.map((color) => (
            <button
              key={color}
              type="button"
              className="swatch"
              style={{ backgroundColor: color }}
              aria-label={t('Background {color}', { color })}
              aria-pressed={backgroundColor === color}
              onClick={() => onBackgroundColorChange(color)}
            />
          ))}
          <input
            type="color"
            className="color-input"
            value={customValue}
            aria-label={t('Custom background color')}
            onChange={(event) => onBackgroundColorChange(event.target.value.toUpperCase())}
          />
          {backgroundColor && (
            <span className="quality-value">{backgroundColor}</span>
          )}
        </div>
      </div>

      <div className="toolbar-group">
        <span className="toolbar-label" id="fmt-label">{t('Format')}</span>
        <div className="segments" role="group" aria-labelledby="fmt-label">
          <button
            type="button"
            aria-pressed={format === 'png'}
            onClick={() => onFormatChange('png')}
          >
            PNG
          </button>
          <button
            type="button"
            aria-pressed={format === 'webp'}
            onClick={() => onFormatChange('webp')}
          >
            WebP
          </button>
        </div>
      </div>

      {format === 'webp' && (
        <div className="toolbar-group">
          <label className="toolbar-label" htmlFor="quality-slider">
            {t('Quality')} <span className="quality-value">{clampQuality(quality).toFixed(2)}</span>
          </label>
          <input
            id="quality-slider"
            type="range"
            min={0.5}
            max={1}
            step={0.05}
            value={quality}
            onChange={(event) => onQualityChange(clampQuality(Number(event.target.value)))}
          />
        </div>
      )}

      <div className="toolbar-actions">
        <button type="button" className="btn" onClick={onReset}>
          {t('New image')}
        </button>
        <button type="button" className="btn btn-primary" onClick={onDownload} disabled={isExporting}>
          {t(isExporting ? 'Preparing…' : 'Download')}
        </button>
      </div>
    </div>
  );
}
