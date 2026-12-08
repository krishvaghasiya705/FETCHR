import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import gsap from 'gsap';
import AppHeader from '../components/AppHeader';
import EmptyState from '../components/EmptyState';
import SourceBadge from '../components/SourceBadge';
import Toast from '../components/Toast';
import { getHistory, removeHistory, openDownloadedFile, revealDownloadedFile } from '../services/api';

const FILTERS = ['All', 'MP4', 'MP3', 'Thumbnail'];

export default function History({ initialItems = [], onHistoryChange, onDownloadRemove }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') || '';
  const candidateFilter = searchParams.get('format') || 'All';
  const filter = FILTERS.includes(candidateFilter) ? candidateFilter : 'All';
  const gridRef = useRef(null);
  const [items, setItems] = useState(initialItems);
  const [toast, setToast] = useState(null);

  const updateSearchParam = (key, value, replace = true) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    }, { replace });
  };

  useLayoutEffect(() => {
    getHistory().then(setItems).catch((error) => setToast(error.message));
  }, []);

  useLayoutEffect(() => {
    onHistoryChange?.(items);
  }, [items, onHistoryChange]);

  const openFile = (filePath) => {
    openDownloadedFile(filePath).catch((error) => setToast(error.message));
  };

  const showInFolder = (filePath) => {
    revealDownloadedFile(filePath).catch((error) => setToast(error.message));
  };

  const removeItem = async (id) => {
    try {
      const result = await removeHistory(id);
      const removedIds = new Set(result?.removedHistoryIds || [id]);
      setItems((prev) => prev.filter((item) => !removedIds.has(item.id)));
      if (result?.removedDownloadId) onDownloadRemove?.(result.removedDownloadId);
    } catch (error) {
      setToast(error.message);
    }
  };

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((h) => {
      const byFilter = filter === 'All' || h.format === filter;
      const byQuery = !q || h.title.toLowerCase().includes(q) || h.file.toLowerCase().includes(q);
      return byFilter && byQuery;
    });
  }, [query, filter, items]);

  useLayoutEffect(() => {
    gsap.fromTo('.hist-card', { opacity: 0, y: 24, scale: 0.97 }, {
      opacity: 1, y: 0, scale: 1, duration: 0.6, ease: 'power3.out', stagger: 0.06,
    });
  }, [list.length, filter, query]);

  return (
    <section className="history">
      <AppHeader
        kicker="Download history"
        title="Everything you kept."
        actions={
          <div className="history__controls">
            <input
              className="search"
              type="search"
              placeholder="Search by title or file name"
              value={query}
              onChange={(e) => updateSearchParam('q', e.target.value)}
              aria-label="Search history"
            />
            <div className="seg">
              {FILTERS.map((f) => (
                <button key={f} className={filter === f ? 'is-on' : ''} onClick={() => updateSearchParam('format', f === 'All' ? '' : f, false)}>{f}</button>
              ))}
            </div>
          </div>
        }
      />

      {list.length === 0 ? (
        <EmptyState
          title="Nothing matches."
          body="Try a different search or clear the filter to see everything you've downloaded."
          action={<button className="ghost-btn" onClick={() => setSearchParams({}, { replace: true })}>Clear filters</button>}
        />
      ) : (
        <div className="history__grid" ref={gridRef}>
          {list.map((h, i) => (
            <article key={h.id} className={`hist-card ${i % 3 === 1 ? 'hist-card--tall' : ''}`}>
              <div className={`hist-card__thumb ${h.format === 'MP3' ? 'is-portrait' : ''}`}>
                <img src={h.thumb} alt="" loading="lazy" />
                <span className="hist-card__fmt">{h.format}</span>
              </div>
              <div className="hist-card__body">
                <SourceBadge source={h.source} />
                <h4 className="hist-card__title">{h.title}</h4>
                <p className="hist-card__file meta">{h.file}</p>
                <div className="hist-card__actions">
                  {h.filePath && (
                    <>
                      <button className="ghost-btn" onClick={() => openFile(h.filePath)}>Open file</button>
                      <button className="ghost-btn" onClick={() => showInFolder(h.filePath)}>Show in folder</button>
                    </>
                  )}
                  <button className="ghost-btn" onClick={() => removeItem(h.id)}>Remove</button>
                </div>
                <div className="hist-card__foot">
                  <span className="meta">{h.date}</span>
                  <span className="meta">{h.quality} · {h.size}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
    </section>
  );
}
