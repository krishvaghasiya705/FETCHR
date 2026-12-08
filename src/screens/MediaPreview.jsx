import { useLayoutEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import SourceBadge from '../components/SourceBadge';
import AppHeader from '../components/AppHeader';

export default function MediaPreview({ onContinue, onBack, media, settings }) {
  const m = media;
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedMode = searchParams.get('mode');
  const mode = requestedMode === 'audio' || requestedMode === 'video'
    ? requestedMode
    : settings?.defaultType === 'audio' ? 'audio' : 'video';
  const requestedQuality = searchParams.get('quality');
  const rootRef = useRef(null);
  const videoId = m?.videoQualities?.some((quality) => quality.id === requestedQuality)
    ? requestedQuality
    : m?.videoQualities?.some((quality) => quality.id === settings?.defaultVideoQuality)
      ? settings.defaultVideoQuality
      : m?.videoQualities?.[0]?.id || '';
  const selectedVideo = m?.videoQualities?.find((quality) => quality.id === videoId) || m?.videoQualities?.[0];
  const audioId = m?.audio?.some((quality) => quality.id === requestedQuality)
    ? requestedQuality
    : m?.audio?.some((quality) => quality.id === settings?.defaultAudioQuality)
      ? settings.defaultAudioQuality
      : m?.audio?.[0]?.id || '';
  const selectedAudio = m?.audio?.find((quality) => quality.id === audioId) || m?.audio?.[0];

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.preview__thumb', { scale: 1.06, opacity: 0, duration: 1.2, ease: 'power3.out' });
      gsap.from('.preview__info > *', { y: 20, opacity: 0, stagger: 0.07, duration: 0.7, ease: 'power3.out', delay: 0.2 });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const switchMode = (next) => {
    if (next === mode) return;
    gsap.fromTo('.preview__options', { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' });
    setSearchParams((current) => {
      const updated = new URLSearchParams(current);
      updated.set('mode', next);
      const quality = next === 'audio' ? audioId : videoId;
      if (quality) updated.set('quality', quality);
      return updated;
    });
  };

  if (!m) return null;

  return (
    <section ref={rootRef} className="preview">
      <AppHeader
        kicker="Media preview"
        title="Review before you fetch."
        actions={<button className="ghost-btn" onClick={onBack}>← New link</button>}
      />

      <div className="preview__grid">
        <div className="preview__stage">
          <div className="preview__thumb">
            <img src={m.thumb} alt={m.title} />
            <div className="preview__thumb-shade" />
            <span className="preview__duration">{m.duration}</span>
          </div>
          <div className="preview__ghost" aria-hidden="true">
            <img src={m.thumb} alt="" />
          </div>
        </div>

        <div className="preview__info">
          <div className="preview__source-row">
            <SourceBadge source={m.source} />
            <span className="meta">{m.published}</span>
          </div>
          <h3 className="preview__title display">{m.title}</h3>
          <div className="preview__creator">
            <span className="avatar" aria-hidden="true">{m.creator.charAt(0)}</span>
            <div>
              <div className="creator-name">{m.creator}</div>
              <div className="muted meta-line">{m.subscribers} · {m.views}</div>
            </div>
          </div>

          <div className="spec-row">
            <div className="spec"><span className="meta">Duration</span><strong>{m.duration}</strong></div>
            <div className="spec"><span className="meta">Resolution</span><strong>{selectedVideo?.res || 'Unavailable'}</strong></div>
            <div className="spec"><span className="meta">Est. size</span><strong>{selectedVideo?.size || 'Size varies'}</strong></div>
          </div>

          <div className="mode-switch" role="tablist">
            <button role="tab" aria-selected={mode === 'video'} className={mode === 'video' ? 'is-on' : ''} onClick={() => switchMode('video')}>Video</button>
            <button role="tab" aria-selected={mode === 'audio'} className={mode === 'audio' ? 'is-on' : ''} onClick={() => switchMode('audio')}>Audio · MP3</button>
            <span className="mode-switch__slider" data-mode={mode} />
          </div>

          <div className="preview__options">
            {mode === 'video' ? (
              <div className="quality-grid">
                {m.videoQualities.map((q) => (
                  <button
                    key={q.id}
                    className={`quality ${videoId === q.id ? 'is-selected' : ''}`}
                    onClick={() => setSearchParams((current) => {
                      const updated = new URLSearchParams(current);
                      updated.set('quality', q.id);
                      return updated;
                    }, { replace: true })}
                    aria-pressed={videoId === q.id}
                  >
                    <span className="quality__label display">{q.label}</span>
                    <span className="meta">{q.res}</span>
                    <span className="quality__size">{q.size} · {q.codec}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="audio-list">
                {m.audio.map((a) => (
                    <button
                      key={a.id}
                      className={`audio-row ${audioId === a.id ? 'is-selected' : ''}`}
                      aria-pressed={audioId === a.id}
                      onClick={() => setSearchParams((current) => {
                        const updated = new URLSearchParams(current);
                        updated.set('quality', a.id);
                        return updated;
                      }, { replace: true })}
                    >
                    <span className="audio-row__bars" aria-hidden="true"><i /><i /><i /><i /></span>
                    <span>{a.label}</span>
                    <span className="meta">{a.size}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <button className="primary-btn" onClick={() => onContinue({ mode, quality: mode === 'audio' ? selectedAudio : selectedVideo })}>
            Configure download
            <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </section>
  );
}
