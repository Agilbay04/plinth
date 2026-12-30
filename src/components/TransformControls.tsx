import type { AspectRatioPreset, TransformState } from '../lib/crop';

interface TransformControlsProps {
  transform: TransformState;
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onFlipHorizontal: () => void;
  onFlipVertical: () => void;
  onResetTransform: () => void;
  aspectPreset: AspectRatioPreset | null;
  onAspectPresetChange: (preset: AspectRatioPreset | null) => void;
}

const PRESETS: { id: AspectRatioPreset | null; label: string }[] = [
  { id: null, label: 'No crop' },
  { id: 'free', label: 'Free' },
  { id: '1:1', label: '1:1' },
  { id: '4:5', label: '4:5' },
  { id: '4:3', label: '4:3' },
  { id: '5:4', label: '5:4' },
  { id: '3:4', label: '3:4' },
  { id: '9:16', label: '9:16' },
  { id: '16:9', label: '16:9' },
];

export default function TransformControls({
  transform,
  onRotateLeft,
  onRotateRight,
  onFlipHorizontal,
  onFlipVertical,
  onResetTransform,
  aspectPreset,
  onAspectPresetChange,
}: TransformControlsProps) {
  const isIdentity =
    transform.rotation === 0 && !transform.flipHorizontal && !transform.flipVertical;

  return (
    <div className="transform-bar" aria-label="Crop and orientation controls">
      <div className="toolbar-group crop-group">
        <span className="toolbar-label" id="crop-label">Crop</span>
        <div className="segments crop-presets" role="group" aria-labelledby="crop-label">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              aria-pressed={aspectPreset === preset.id}
              onClick={() => onAspectPresetChange(preset.id)}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <span className="transform-separator" aria-hidden="true" />

      <div className="toolbar-group">
        <span className="toolbar-label" id="rotate-label">Rotate</span>
        <div className="segments" role="group" aria-labelledby="rotate-label">
          <button
            type="button"
            onClick={onRotateLeft}
            aria-label="Rotate left 90°"
            title="Rotate left 90°"
          >
            -90°
          </button>
          <button
            type="button"
            onClick={onRotateRight}
            aria-label="Rotate right 90°"
            title="Rotate right 90°"
          >
            +90°
          </button>
        </div>
      </div>

      <div className="toolbar-group">
        <span className="toolbar-label" id="flip-label">Flip</span>
        <div className="segments" role="group" aria-labelledby="flip-label">
          <button
            type="button"
            aria-pressed={transform.flipHorizontal}
            onClick={onFlipHorizontal}
            aria-label="Flip horizontal"
            title="Flip horizontal"
          >
            Horizontal
          </button>
          <button
            type="button"
            aria-pressed={transform.flipVertical}
            onClick={onFlipVertical}
            aria-label="Flip vertical"
            title="Flip vertical"
          >
            Vertical
          </button>
        </div>
      </div>

      <button
        type="button"
        className="btn btn-compact"
        onClick={onResetTransform}
        disabled={isIdentity}
      >
        Reset transform
      </button>
    </div>
  );
}
