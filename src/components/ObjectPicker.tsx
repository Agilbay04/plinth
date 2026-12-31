import { useId, useRef, useState, type PointerEvent } from 'react';
import type { Translate } from '../lib/i18n';
import { normalizePoint, selectionPath, type ObjectSelection, type SelectionLoop, type SelectionPoint } from '../lib/objectSelection';

interface Props {
  t: Translate;
  url: string;
  name: string;
  onApply: (selection: ObjectSelection | null) => void;
  onCancel: () => void;
  onImageError: () => void;
}

const center = { x: .5, y: .5 };
const steps: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
};

export default function ObjectPicker({ t, url, name, onApply, onCancel, onImageError }: Props) {
  const [size, setSize] = useState({ width: 1, height: 1 });
  const [loaded, setLoaded] = useState(false);
  const [selection, setSelection] = useState<ObjectSelection>([]);
  const [draft, setDraft] = useState<SelectionLoop | null>(null);
  const [cursor, setCursor] = useState(center);
  const [showCursor, setShowCursor] = useState(false);
  const drawing = useRef<{ id: number; points: SelectionPoint[] } | null>(null);
  const maskId = useId();
  const paths = selection.map((loop) => selectionPath(loop, 1000, 1000));
  const draftPath = draft?.map(({ x, y }) => `${x * 1000},${y * 1000}`).join(' ');

  function point(event: PointerEvent<SVGSVGElement>) {
    return normalizePoint(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect());
  }

  function finish(event: PointerEvent<SVGSVGElement>) {
    const session = drawing.current;
    if (session?.id !== event.pointerId) return;
    const next = [...session.points, point(event)];
    drawing.current = null;
    setDraft(null);
    if (selectionPath(next)) setSelection((current) => [...current, next]);
  }

  return (
    <section className="object-picker" aria-labelledby="object-picker-title">
      <div>
        <h1 id="object-picker-title">{t('Select objects')}</h1>
        <p id="object-picker-help">{t('Draw a separate loop around each object to keep. Everything outside the selected areas will be removed.')}</p>
      </div>
      <div className="object-stage" style={{ '--object-ratio': size.width / size.height } as React.CSSProperties}>
        <img src={url} alt={t('Original image: {name}', { name })} draggable={false}
          onLoad={(event) => {
            const image = event.currentTarget;
            setSize({ width: image.naturalWidth, height: image.naturalHeight });
            setLoaded(true);
          }} onError={onImageError} />
        {loaded && <svg className="object-lasso" viewBox="0 0 1000 1000" preserveAspectRatio="none"
          role="group" tabIndex={0} aria-label={t('Object selection canvas')} aria-describedby="object-picker-help object-picker-keys"
          onPointerDown={(event) => {
            if (event.button !== 0 || drawing.current) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            const points = [point(event)];
            drawing.current = { id: event.pointerId, points };
            setShowCursor(false);
            setDraft(points);
          }} onPointerMove={(event) => {
            const session = drawing.current;
            if (session?.id !== event.pointerId) return;
            const next = point(event);
            const last = session.points.at(-1)!;
            if (Math.hypot(next.x - last.x, next.y - last.y) < .002) return;
            session.points.push(next);
            setDraft([...session.points]);
          }} onPointerUp={finish} onLostPointerCapture={() => {
            if (!drawing.current) return;
            drawing.current = null;
            setDraft(null);
          }} onBlur={() => setShowCursor(false)} onKeyDown={(event) => {
            const delta = steps[event.key];
            if (delta) {
              event.preventDefault();
              setShowCursor(true);
              const step = event.shiftKey ? .1 : .025;
              setCursor(({ x, y }) => normalizePoint(x + delta[0] * step, y + delta[1] * step, { left: 0, top: 0, width: 1, height: 1 }));
            } else if (event.key === ' ') {
              event.preventDefault();
              setShowCursor(true);
              setDraft((points) => [...(points ?? []), cursor]);
            } else if (event.key === 'Enter' && draft) {
              event.preventDefault();
              if (selectionPath(draft)) { setSelection((current) => [...current, draft]); setDraft(null); }
            } else if (event.key === 'Escape') {
              setDraft(null);
              setShowCursor(false);
            }
          }}>
          {paths.length > 0 && <>
            <defs>
              <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">
                <rect width="1000" height="1000" fill="white" />
                {paths.map((path, index) => <path key={index} d={path} fill="black" fillRule="evenodd" />)}
              </mask>
            </defs>
            {!draft && <rect width="1000" height="1000" fill="rgb(0 0 0 / 48%)" mask={`url(#${maskId})`} />}
            {paths.map((path, index) => <path key={index} className="object-outline" d={path} />)}
          </>}
          {draft && <polyline className="object-outline" points={draftPath} />}
          {showCursor && <path className="object-outline" d={`M${cursor.x * 1000 - 14} ${cursor.y * 1000}h28M${cursor.x * 1000} ${cursor.y * 1000 - 14}v28`} />}
        </svg>}
      </div>
      <p id="object-picker-keys" className="visually-hidden-input">{t('Keyboard: use arrows to move, Space to add a point, and Enter to close the selection.')}</p>
      <div className="object-picker-actions">
        <button type="button" className="btn" onClick={onCancel}>{t('Cancel')}</button>
        <button type="button" className="btn" disabled={!selection.length || !!draft} onClick={() => setSelection((current) => current.slice(0, -1))}>{t('Undo last area')}</button>
        <button type="button" className="btn" disabled={!selection.length && !draft} onClick={() => { setSelection([]); setDraft(null); }}>{t('Clear selection')}</button>
        <button type="button" className="btn" disabled={!loaded} onClick={() => onApply(null)}>{t('Keep all objects')}</button>
        <button type="button" className="btn btn-primary" disabled={!selection.length || !!draft} onClick={() => onApply(selection)}>{t(selection.length > 1 ? 'Keep selected areas' : 'Keep selected area')}</button>
      </div>
      <p role="status" className="object-selection-count">{selection.length > 0 ? t(selection.length === 1 ? '1 area selected' : '{count} areas selected', { count: selection.length }) : ''}</p>
    </section>
  );
}
