import { useLayoutEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import AppHeader from '../components/AppHeader';
import Toast from '../components/Toast';
import { startDownload } from '../services/api';

export default function DownloadConfig({ onBack, onQueued, media, settings }) {
  const m = media;
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedMode = searchParams.get('mode');
  const type = requestedMode === 'audio' || requestedMode === 'video'
    ? requestedMode
    : settings?.defaultType === 'audio' ? 'audio' : 'video';
  const defaultQuality = (
    type === 'audio'
      ? settings?.defaultAudioQuality || m?.audio?.[0]?.id || 'mp3-320'
      : settings?.defaultVideoQuality || m?.videoQualities?.[0]?.id || ''
  );
  const requestedQuality = searchParams.get('quality');
  const availableQualities = type === 'audio' ? m?.audio : m?.videoQualities;
  const availableDefaultQuality = availableQualities?.some((item) => item.id === defaultQuality)
    ? defaultQuality
    : availableQualities?.[0]?.id || defaultQuality;
  const quality = availableQualities?.some((item) => item.id === requestedQuality)
    ? requestedQuality
    : availableDefaultQuality;
  const thumbnailParam = searchParams.get('thumbnail');
  const thumbs = thumbnailParam == null ? Boolean(settings?.saveThumbnails) : thumbnailParam === '1';
  const [toast, setToast] = useState(null);
  const rootRef = useRef(null);

  const updateParams = (updates) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      Object.entries(updates).forEach(([key, value]) => {
        if (value == null || value === '') next.delete(key);
        else next.set(key, String(value));
      });
      return next;
    }, { replace: true });
  };

  useLayoutEffect(() => {
    if (!m || !rootRef.current) return undefined;
    const ctx = gsap.context(() => {
      gsap.from('.config__panel', { y: 30, opacity: 0, duration: 0.8, ease: 'power3.out' });
    }, rootRef);
    return () => ctx.revert();
  }, [m]);

  if (!m) return null;

  const selectedQuality = m.videoQualities.find((q) => q.id === quality) ?? m.videoQualities[0] ?? { id: '', label: 'Available', size: 'Size varies' };
  const estimate = type === 'video' ? selectedQuality.size : m.audio[0]?.size || 'Size varies';

  const handleQueue = async () => {
    try {
      const item = await startDownload({
        url: m.rawUrl,
        title: m.title,
        thumbnail: m.thumb,
        source: m.source,
        mode: type,
        quality: selectedQuality,
        bitrate: quality?.startsWith?.('mp3') ? m.audio.find((a) => a.id === quality)?.bitrate : '192K',
        saveThumbnail: thumbs,
        destination: settings?.downloadPath,
      });
      setToast(type === 'video' ? `${selectedQuality.label} download started` : 'MP3 download started');
      onQueued?.(item);
    } catch (error) {
      setToast(error.message);
    }
  };

  return (
    <section ref={rootRef} className="config">
      <AppHeader
        kicker="Download configuration"
        title="Shape the file."
        actions={<button className="ghost-btn" onClick={onBack}>← Back to preview</button>}
      />

      <div className="config__layout">
        <div className="config__panel config__panel--main">
          <div className="config__section">
            <div className="meta">Output type</div>
            <div className="type-cards">
              <button className={`type-card ${type === 'video' ? 'is-on' : ''}`} onClick={() => updateParams({ mode: 'video', quality: settings?.defaultVideoQuality || m.videoQualities?.[0]?.id })}>
                <span className="type-card__tag">MP4</span>
                <span className="type-card__name display">Video</span>
                <span className="muted">Full picture and sound, muxed into one file.</span>
              </button>
              <button className={`type-card ${type === 'audio' ? 'is-on' : ''}`} onClick={() => updateParams({ mode: 'audio', quality: settings?.defaultAudioQuality || m.audio?.[0]?.id || 'mp3-320' })}>
                <span className="type-card__tag">MP3</span>
                <span className="type-card__name display">Audio</span>
                <span className="muted">Sound only, tagged with title and creator.</span>
              </button>
            </div>
          </div>

          <div className="config__section">
            <div className="meta">{type === 'video' ? 'Resolution' : 'Bitrate'}</div>
            {type === 'video' ? (
              <div className="ladder">
                {m.videoQualities.map((q) => (
                  <button
                    key={q.id}
                    className={`ladder__step ${quality === q.id ? 'is-on' : ''}`}
                    style={{ '--h': `${(Number(q.id) / 2160) * 100}%` }}
                    onClick={() => updateParams({ quality: q.id })}
                    aria-pressed={quality === q.id}
                  >
                    <span className="ladder__bar" />
                    <span className="ladder__label display">{q.label}</span>
                    <span className="meta">{q.size}</span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="ladder ladder--audio">
                {m.audio.map((a) => (
                  <button
                    key={a.id}
                    className={`ladder__step ${quality === a.id ? 'is-on' : ''}`}
                    onClick={() => updateParams({ quality: a.id })}
                    aria-pressed={quality === a.id}
                  >
                    <span className="ladder__label display">{a.label.split('· ')[1]}</span>
                    <span className="meta">{a.size}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="config__section config__section--row">
            <div>
              <div className="meta">Thumbnail</div>
              <p className="muted small">Save the cover art as a separate JPG next to the file.</p>
            </div>
            <button
              className={`switch ${thumbs ? 'is-on' : ''}`}
              role="switch"
              aria-checked={thumbs}
              onClick={() => updateParams({ thumbnail: thumbs ? '0' : '1' })}
            >
              <span className="switch__knob" />
            </button>
          </div>
        </div>

        <aside className="config__panel config__panel--side">
          <div className="side-thumb">
            <img src={m.thumb} alt="" />
          </div>
          <h4 className="side-title display">{m.title}</h4>

          <dl className="summary">
            <div><dt className="meta">Format</dt><dd>{type === 'video' ? `MP4 · ${selectedQuality.label}` : 'MP3'}</dd></div>
            <div><dt className="meta">Estimated size</dt><dd>{estimate}{thumbs ? ' + 1.2 MB' : ''}</dd></div>
            <div><dt className="meta">Destination</dt><dd className="path">{settings?.downloadPath || 'Default Downloads folder'}</dd></div>
          </dl>

          <button className="primary-btn primary-btn--block" onClick={handleQueue}>
            {type === 'video' ? 'Download video' : 'Download MP3'}
            <span aria-hidden="true">↓</span>
          </button>
        </aside>
      </div>

      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </section>
  );
}
