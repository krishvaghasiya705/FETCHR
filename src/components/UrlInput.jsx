import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import FetchStatusPanel from './FetchStatusPanel';

export default function UrlInput({ onSubmit, fetching, fetchStage, fetchError, initialValue = '' }) {
  const [value, setValue] = useState('');
  const [focused, setFocused] = useState(false);
  const glowRef = useRef(null);

  useEffect(() => {
    setValue(initialValue);
  }, [initialValue]);

  const handleFocus = () => {
    setFocused(true);
    gsap.to(glowRef.current, { opacity: 1, scale: 1, duration: 0.6, ease: 'power3.out' });
  };
  const handleBlur = () => {
    setFocused(false);
    gsap.to(glowRef.current, { opacity: 0, scale: 0.96, duration: 0.5, ease: 'power2.out' });
  };

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setValue(text);
    } catch {
      /* clipboard unavailable in some contexts; no-op for UI prototype */
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (!fetching && value.trim()) onSubmit?.(value.trim());
  };

  return (
    <div className="url-input-wrap">
      <form className={`url-input ${focused ? 'is-focused' : ''}`} onSubmit={submit} aria-busy={fetching}>
        <div ref={glowRef} className="url-input__glow" aria-hidden="true" />
        <div className="url-input__field">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d="M10 13a5 5 0 007 0l3-3a5 5 0 00-7-7l-1 1M14 11a5 5 0 00-7 0l-3 3a5 5 0 007 7l1-1" />
          </svg>
          <input
            type="text"
            placeholder="Paste a YouTube, Shorts or Reels link"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onFocus={handleFocus}
            onBlur={handleBlur}
            aria-label="Media URL"
            disabled={fetching}
          />
        </div>
        <button type="button" className="url-input__paste" onClick={handlePaste} disabled={fetching}>Paste</button>
        <button type="submit" className={`url-input__go ${fetching ? 'is-fetching' : ''}`} disabled={!value.trim() || fetching}>
          {fetching ? 'Fetching...' : 'Fetch'}
          {fetching ? <span className="url-input__spinner" aria-hidden="true" /> : <span aria-hidden="true">→</span>}
        </button>
      </form>
      {(fetchStage || fetchError) && (
        <FetchStatusPanel
          stage={fetchStage}
          error={fetchError}
          onRetry={() => onSubmit?.(value.trim())}
        />
      )}
    </div>
  );
}
