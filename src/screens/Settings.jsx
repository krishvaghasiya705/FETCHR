import { useEffect, useState } from 'react';
import AppHeader from '../components/AppHeader';
import Toast from '../components/Toast';
import { updateSettings } from '../services/api';

const THEMES = ['dark', 'system', 'light'];
const DEFAULTS = {
  defaultType: 'video',
  defaultVideoQuality: '1080',
  defaultAudioQuality: 'mp3-320',
  saveThumbnails: false,
  theme: 'dark',
  concurrent: 3,
  notifications: true,
};

export default function Settings({ initialSettings, onSettingsChange }) {
  const [s, setS] = useState({ ...DEFAULTS, ...initialSettings });
  const [downloadPathDraft, setDownloadPathDraft] = useState(initialSettings?.downloadPath || '');
  const [toast, setToast] = useState(null);
  const set = (k, v) => {
    const next = { ...s, [k]: v };
    setS(next);
    onSettingsChange?.(next);
    updateSettings(next).catch((error) => setToast(error.message));
  };
  const notificationsSupported = 'Notification' in window;
  const notificationsEnabled = notificationsSupported
    && Notification.permission === 'granted'
    && Boolean(s.notifications);
  const toggleNotifications = async () => {
    if (s.notifications && (!notificationsSupported || Notification.permission === 'denied')) {
      set('notifications', false);
      return;
    }
    if (!notificationsEnabled) {
      if (!notificationsSupported) {
        setToast('This browser does not support desktop notifications.');
        return;
      }
      if (Notification.permission !== 'granted') {
        try {
          const permission = await Notification.requestPermission();
          if (permission !== 'granted') {
            setToast('Allow notifications in your browser settings to receive download alerts.');
            return;
          }
        } catch {
          setToast('Allow notifications in your browser settings to receive download alerts.');
          return;
        }
      }
      set('notifications', true);
      return;
    }
    set('notifications', false);
  };

  useEffect(() => {
    if (initialSettings) {
      setS((current) => ({ ...current, ...initialSettings }));
      setDownloadPathDraft(initialSettings.downloadPath || '');
    }
  }, [initialSettings]);

  return (
    <section className="settings">
      <AppHeader kicker="Settings" title="Tune the workspace." />

      <div className="settings__grid">
        <div className="set-block">
          <div className="meta">Storage</div>
          <div className="set-row">
            <div className="settings__location">
              <div className="set-label">Download location</div>
              <input
                className="path path--lg settings__location-input"
                value={downloadPathDraft}
                onChange={(e) => setDownloadPathDraft(e.target.value)}
                onBlur={() => {
                  const path = downloadPathDraft.trim();
                  if (!path) {
                    setToast('Download location cannot be empty.');
                    setDownloadPathDraft(s.downloadPath || '');
                  } else if (path !== s.downloadPath) {
                    set('downloadPath', path);
                  }
                }}
                aria-label="Download location"
              />
            </div>
          </div>
          <div className="set-row">
            <div>
              <div className="set-label">Concurrent downloads</div>
              <div className="muted small">Files downloading at the same time.</div>
            </div>
            <div className="stepper">
              <button onClick={() => set('concurrent', Math.max(1, s.concurrent - 1))} aria-label="Decrease">−</button>
              <span className="display">{s.concurrent}</span>
              <button onClick={() => set('concurrent', Math.min(6, s.concurrent + 1))} aria-label="Increase">+</button>
            </div>
          </div>
        </div>

        <div className="set-block">
          <div className="meta">Defaults</div>
          <div className="set-row">
            <div className="set-label">Default type</div>
            <div className="seg">
              <button className={s.defaultType === 'video' ? 'is-on' : ''} onClick={() => set('defaultType', 'video')}>Video</button>
              <button className={s.defaultType === 'audio' ? 'is-on' : ''} onClick={() => set('defaultType', 'audio')}>Audio</button>
            </div>
          </div>
          <div className="set-row">
            <div className="set-label">Default video quality</div>
            <div className="seg">
              {['720', '1080', '2160'].map((q) => (
                <button key={q} className={s.defaultVideoQuality === q ? 'is-on' : ''} onClick={() => set('defaultVideoQuality', q)}>
                  {q === '2160' ? '4K' : `${q}p`}
                </button>
              ))}
            </div>
          </div>
          <div className="set-row">
            <div className="set-label">Default audio quality</div>
            <div className="seg">
              {['mp3-320', 'mp3-192', 'mp3-128'].map((quality) => (
                <button
                  key={quality}
                  className={s.defaultAudioQuality === quality ? 'is-on' : ''}
                  onClick={() => set('defaultAudioQuality', quality)}
                >
                  {quality.slice(4)} kbps
                </button>
              ))}
            </div>
          </div>
          <div className="set-row">
            <div className="set-label">Save thumbnails</div>
            <button className={`switch ${s.saveThumbnails ? 'is-on' : ''}`} role="switch" aria-checked={s.saveThumbnails} onClick={() => set('saveThumbnails', !s.saveThumbnails)}>
              <span className="switch__knob" />
            </button>
          </div>
        </div>

        <div className="set-block">
          <div className="meta">Appearance</div>
          <div className="set-row">
            <div className="set-label">Theme</div>
            <div className="seg">
              {THEMES.map((t) => (
                <button key={t} className={s.theme === t ? 'is-on' : ''} onClick={() => set('theme', t)}>
                  {t[0].toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
          </div>
          <div className="set-row">
            <div className="set-label">Completion notifications</div>
            <button className={`switch ${notificationsEnabled ? 'is-on' : ''}`} role="switch" aria-checked={notificationsEnabled} onClick={toggleNotifications}>
              <span className="switch__knob" />
            </button>
          </div>
        </div>

        <div className="set-block set-block--about">
          <div className="about-mark display">F</div>
          <div>
            <div className="display about-name">FETCHR</div>
            <div className="muted small">Version 0.1.0 · Personal media fetcher</div>
            <div className="meta about-meta">Local downloader · yt-dlp + FFmpeg</div>
          </div>
        </div>
      </div>
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </section>
  );
}
