import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import AppHeader from '../components/AppHeader';
import ProgressBar from '../components/ProgressBar';
import EmptyState from '../components/EmptyState';
import Toast from '../components/Toast';
import { cancelDownload, openDownloadedFile, removeDownload, retryDownload, revealDownloadedFile } from '../services/api';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'completed', label: 'Completed' },
  { id: 'failed', label: 'Failed' },
];

const matches = (tab, status) => {
  if (tab === 'all') return true;
  if (tab === 'active') return status === 'active' || status === 'paused' || status === 'preparing';
  if (tab === 'completed') return status === 'done';
  return status === 'failed' || status === 'cancelled';
};

export default function DownloadManager({ items = [], tab = 'active', onTabChange, onDownloadUpdate, onDownloadRemove, loading = false }) {
  const rootRef = useRef(null);
  const listRef = useRef(null);
  const animatedRowsRef = useRef(new Set());
  const [toast, setToast] = useState(null);

  const visible = items.filter((d) => matches(tab, d.status));
  const visibleIds = visible.map((item) => item.id).join('|');

  useLayoutEffect(() => {
    const rows = rootRef.current?.querySelectorAll('.dl-row') || [];
    rows.forEach((row) => {
      const id = row.dataset.downloadId;
      if (!id || animatedRowsRef.current.has(id)) return;
      animatedRowsRef.current.add(id);
      gsap.fromTo(row, { x: -16 }, { x: 0, duration: 0.55, ease: 'power3.out', clearProps: 'transform' });
    });
  }, [visibleIds]);

  useLayoutEffect(() => {
    gsap.fromTo(listRef.current, { y: 10 }, { y: 0, duration: 0.45, ease: 'power2.out', clearProps: 'transform' });
  }, [tab]);

  const cancel = async (id) => {
    try {
      const item = await cancelDownload(id);
      onDownloadUpdate?.(item);
    } catch (error) {
      setToast(error.message);
    }
  };

  const retry = async (id) => {
    try {
      const item = await retryDownload(id);
      onDownloadUpdate?.(item);
      onTabChange?.('active');
    } catch (error) {
      setToast(error.message);
    }
  };

  const remove = async (id) => {
    try {
      await removeDownload(id);
      onDownloadRemove?.(id);
    } catch (error) {
      setToast(error.message);
    }
  };

  const openFile = (filePath) => {
    openDownloadedFile(filePath).catch((error) => setToast(error.message));
  };

  const showInFolder = (filePath) => {
    revealDownloadedFile(filePath).catch((error) => setToast(error.message));
  };

  const count = (t) => items.filter((d) => matches(t, d.status)).length;

  return (
    <section ref={rootRef} className="manager">
      <AppHeader
        kicker="Download manager"
        title="The queue, in motion."
        actions={
          <div className="seg">
            {TABS.map((t) => (
              <button key={t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => onTabChange?.(t.id)}>
                {t.label} <span className="seg__count">{count(t.id)}</span>
              </button>
            ))}
          </div>
        }
      />

      <div className="manager__list" ref={listRef}>
        {loading && items.length === 0 ? (
          <EmptyState title="Syncing your queue." body="Checking for active downloads." />
        ) : visible.length === 0 ? (
          <EmptyState
            title={tab === 'failed' ? 'Nothing failed.' : tab === 'completed' ? 'No completed files yet.' : 'The queue is quiet.'}
            body="Fetched media will appear here as it downloads."
          />
        ) : (
          visible.map((d) => (
            <article key={d.id} data-download-id={d.id} className={`dl-row dl-row--${d.status}`}>
              <div className="dl-row__thumb">
                <img src={d.thumb} alt="" />
              </div>

              <div className="dl-row__main">
                <div className="dl-row__head">
                  <h4 className="dl-row__title">{d.title}</h4>
                  <span className="meta">{d.format}</span>
                </div>

                {d.status === 'failed' ? (
                  <p className="dl-row__error">{d.error} · {d.done} of {d.size}</p>
                ) : (
                  <ProgressBar value={d.progress} status={d.status} />
                )}

                <div className="dl-row__stats meta">
                  <span>{d.done} / {d.size}</span>
                  {d.status === 'active' && <span>{d.speed}</span>}
                  {d.status === 'active' && <span>ETA {d.eta}</span>}
                  {d.status === 'paused' && <span>Paused</span>}
                  {d.status === 'preparing' && <span>Waiting for a download slot</span>}
                  {d.status === 'done' && <span>Complete</span>}
                </div>
              </div>

              <div className="dl-row__pct display">
                {d.status === 'done' ? '✓' : `${d.progress}%`}
              </div>

              <div className="dl-row__actions">
                {d.status === 'done' && (
                  <>
                    <button className="icon-btn" onClick={() => d.filePath && openFile(d.filePath)} aria-label="Open file" title="Open file">▢</button>
                    <button className="icon-btn" onClick={() => d.filePath && showInFolder(d.filePath)} aria-label="Show in folder" title="Show in folder">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M3 7a2 2 0 012-2h5l2 2h7a2 2 0 012 2v1H3V7z" />
                        <path d="M3 10h18l-2 9H5l-2-9z" />
                      </svg>
                    </button>
                  </>
                )}
                {(d.status === 'failed' || d.status === 'cancelled') && (
                  <>
                    <button className="ghost-btn" onClick={() => retry(d.id)}>Retry</button>
                    <button className="ghost-btn" onClick={() => remove(d.id)}>Remove</button>
                  </>
                )}
                {d.status === 'done' && (
                  <button className="ghost-btn" onClick={() => remove(d.id)}>Remove</button>
                )}
                {(d.status === 'active' || d.status === 'paused' || d.status === 'preparing') && (
                  <button className="icon-btn icon-btn--danger" onClick={() => cancel(d.id)} aria-label="Cancel">✕</button>
                )}
              </div>
            </article>
          ))
        )}
      </div>
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </section>
  );
}
