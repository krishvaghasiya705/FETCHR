import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import UrlInput from '../components/UrlInput';
import FloatingMediaCard from '../components/FloatingMediaCard';
import SourceBadge from '../components/SourceBadge';
import { openDownloadedFile } from '../services/api';

export default function Dashboard({ onFetch, fetching, fetchStage, fetchError, history, downloads, onOpenQueue, initialUrl = '' }) {
  const rootRef = useRef(null);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      gsap.from('.dash__headline .line > span', {
        yPercent: 110,
        duration: 1.1,
        ease: 'power4.out',
        stagger: 0.09,
      });
      gsap.from('.dash__intro, .dash__input, .dash__platforms', {
        opacity: 0,
        y: 16,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.08,
        delay: 0.35,
      });
      gsap.to('.float-card', {
        y: (i) => (i % 2 === 0 ? -14 : 12),
        duration: 4,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
        stagger: 0.4,
      });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  const activeCount = downloads.filter((d) => d.status === 'active').length;
  const waitingCount = downloads.filter((d) => d.status === 'preparing').length;
  const recentMedia = history.slice(0, 5);

  return (
    <section ref={rootRef} className="dash">
      <div className="dash__copy">
        <div className="meta dash__intro">Personal media fetcher · Desktop</div>

        <h1 className="dash__headline display">
          <span className="line"><span>Keep what</span></span>
          <span className="line"><span>moves you.</span></span>
        </h1>

        <p className="dash__intro muted">
          Drop a link from YouTube, Shorts or Reels. FETCHR previews the frame, lays out every
          format, and keeps the rest in order.
        </p>

        <div className="dash__input">
          <UrlInput onSubmit={onFetch} fetching={fetching} fetchStage={fetchStage} fetchError={fetchError} initialValue={initialUrl} />
        </div>

        <div className="dash__platforms">
          <span className="meta">Supports</span>
          <span className="platform-chip platform-chip--yt">YouTube</span>
          <span className="platform-chip platform-chip--shorts">Shorts</span>
          <span className="platform-chip platform-chip--ig">Reels</span>
        </div>

        <div className="dash__activity">
          <button className="activity-pill" onClick={onOpenQueue}>
            <span className="activity-pill__dot" />
            <span>{activeCount} downloading{waitingCount ? ` · ${waitingCount} waiting` : ''}</span>
            <span className="muted">→</span>
          </button>
        </div>
      </div>

      <div className="dash__composition" aria-hidden="false">
        {recentMedia.slice(0, 4).map((item, index) => (
          <FloatingMediaCard
            key={item.id}
            item={{ ...item, thumb: item.thumb || '', duration: item.quality || item.format }}
            className={`fc fc--${['a', 'b', 'c', 'd'][index]}`}
            depth={4 - index}
            delay={index * 0.4}
          />
        ))}
      </div>

      <div className="dash__recent">
        <div className="meta">Recently fetched</div>
        <div className="dash__recent-row">
          {recentMedia.map((m) => (
            <button key={m.id} className="recent-tile" onClick={() => m.filePath && openDownloadedFile(m.filePath).catch(() => {})}>
              {m.thumb ? <img src={m.thumb} alt="" loading="lazy" /> : <div />}
              <div className="recent-tile__body">
                <span className="recent-tile__title">{m.title}</span>
                <span className="recent-tile__foot">
                  <SourceBadge source={m.source} />
                  <span className="meta">{m.duration}</span>
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
