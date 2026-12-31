import type { Translate } from '../lib/i18n';
import { useRef, useState } from 'react';
import { MAX_FILE_SIZE_BYTES, formatBytes } from '../lib/validation';

interface DropzoneProps {
  t: Translate;
  onFile: (file: File) => void;
}

export default function Dropzone({ t, onFile }: DropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  const openPicker = () => inputRef.current?.click();

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openPicker();
    }
  };

  const handleDrop = (event: React.DragEvent) => {
    event.preventDefault();
    setIsDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onFile(file);
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) onFile(file);
    event.target.value = '';
  };

  return (
    <div
      className={`dropzone${isDragOver ? ' is-drag-over' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={t('Upload an image to remove its background')}
      onClick={openPicker}
      onKeyDown={handleKeyDown}
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
    >
      <div className="dropzone-title">{t('Drop an image')}</div>
      <p className="dropzone-hint">
        {t('PNG, JPG, or WebP up to {size}. Processed locally in your browser — nothing is uploaded.', { size: formatBytes(MAX_FILE_SIZE_BYTES) })}
      </p>
      <button type="button" className="btn btn-primary dropzone-button" onClick={(event) => { event.stopPropagation(); openPicker(); }}>
        {t('Choose image')}
      </button>
      <input
        ref={inputRef}
        className="visually-hidden-input"
        type="file"
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
        aria-label={t('Choose an image file')}
        onChange={handleChange}
      />
    </div>
  );
}
