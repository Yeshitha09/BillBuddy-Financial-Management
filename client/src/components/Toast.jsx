import { useEffect, useRef, useState } from 'react';

const EXIT_MS = 240;
const ENTER_MS = 380;

function ToastIcon({ type }) {
  if (type === 'success') {
    return (
      <svg className="toast-glyph" viewBox="0 0 24 24" aria-hidden="true">
        <path className="toast-glyph-check" d="M6.8 12.3l3.3 3.3 7.1-7.4" />
      </svg>
    );
  }

  if (type === 'warning') {
    return (
      <svg className="toast-glyph" viewBox="0 0 24 24" aria-hidden="true">
        <path
          className="toast-glyph-shape"
          d="M12 3.6L21.2 19.4a1.1 1.1 0 0 1-1 1.6H3.8a1.1 1.1 0 0 1-1-1.6L12 3.6z"
        />
        <path className="toast-glyph-mark" d="M12 9v5.2" />
        <circle className="toast-glyph-dot" cx="12" cy="16.8" r="0.9" />
      </svg>
    );
  }

  if (type === 'info') {
    return (
      <svg className="toast-glyph" viewBox="0 0 24 24" aria-hidden="true">
        <circle className="toast-glyph-ring" cx="12" cy="12" r="10" />
        <path className="toast-glyph-mark" d="M12 10.4v5.4" />
        <circle className="toast-glyph-dot" cx="12" cy="7.6" r="0.95" />
      </svg>
    );
  }

  return (
    <svg className="toast-glyph" viewBox="0 0 24 24" aria-hidden="true">
      <circle className="toast-glyph-ring" cx="12" cy="12" r="10" />
      <path className="toast-glyph-mark" d="M8.4 8.4l7.2 7.2M15.6 8.4l-7.2 7.2" />
    </svg>
  );
}

/**
 * Centered frosted toast with enter/exit motion.
 * Types: success | error | warning | info
 */
export default function Toast({ message, type = 'success', onClose, duration = 2500 }) {
  const [phase, setPhase] = useState('enter');
  const generationRef = useRef(0);
  const onCloseRef = useRef(onClose);
  const timersRef = useRef([]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  function clearTimers() {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }

  function schedule(fn, ms) {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }

  function beginExit(gen) {
    if (gen !== generationRef.current) return;
    setPhase('exit');
    schedule(() => {
      if (gen === generationRef.current) onCloseRef.current?.();
    }, EXIT_MS);
  }

  useEffect(() => {
    if (!message) return undefined;

    generationRef.current += 1;
    const gen = generationRef.current;
    clearTimers();
    setPhase('enter');

    schedule(() => {
      if (gen === generationRef.current) setPhase('shown');
    }, ENTER_MS);

    schedule(() => beginExit(gen), duration);

    return () => clearTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restart only when content changes
  }, [message, type, duration]);

  if (!message) return null;

  const tone = ['success', 'error', 'warning', 'info'].includes(type) ? type : 'info';

  return (
    <div className="toast-host" aria-live="polite" aria-atomic="true">
      <div className={`toast toast-${tone} toast-phase-${phase}`} role="status">
        <span className={`toast-icon toast-icon-${tone}`} aria-hidden="true">
          <ToastIcon type={tone} />
        </span>
        <p className="toast-text">{message}</p>
        <button
          type="button"
          className="toast-close"
          onClick={() => beginExit(generationRef.current)}
          aria-label="Dismiss notification"
        >
          <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
            <path
              d="M4.2 4.2l7.6 7.6M11.8 4.2l-7.6 7.6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
