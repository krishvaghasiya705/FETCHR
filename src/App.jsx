import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import AppSidebar from './components/AppSidebar';
import LiquidCursor from './components/LiquidCursor';
import LoadingScreen from './components/LoadingScreen';
import Dashboard from './screens/Dashboard';
import MediaPreview from './screens/MediaPreview';
import DownloadConfig from './screens/DownloadConfig';
import DownloadManager from './screens/DownloadManager';
import History from './screens/History';
import Settings from './screens/Settings';
import Toast from './components/Toast';
import { fetchMediaInfo, getDownloads, getHistory, getSettings } from './services/api';
import { mergeDownloads } from './services/downloadState';

const validateMediaUrl = (value) => {
  let url;
  try {
    url = new URL(value);
  } catch {
    return 'Enter a valid media URL.';
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    return 'Only HTTP or HTTPS links are supported.';
  }
  const host = url.hostname.toLowerCase();
  const supported = host === 'youtube.com'
    || host.endsWith('.youtube.com')
    || host === 'youtu.be'
    || host === 'instagram.com'
    || host.endsWith('.instagram.com');
  return supported ? null : 'This platform is not supported. Use a YouTube or public Instagram link.';
};

const mediaCacheKey = (url) => `fetchr:media:${encodeURIComponent(url)}`;

const readCachedMedia = (url) => {
  try {
    const cached = JSON.parse(sessionStorage.getItem(mediaCacheKey(url)) || 'null');
    return cached?.url === url ? cached.media : null;
  } catch {
    return null;
  }
};

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const [booted, setBooted] = useState(false);
  const [mediaRecord, setMediaRecord] = useState(null);
  const [downloads, setDownloads] = useState([]);
  const [downloadsLoaded, setDownloadsLoaded] = useState(false);
  const [history, setHistory] = useState([]);
  const [settings, setSettings] = useState(null);
  const [fetching, setFetching] = useState(false);
  const [fetchStage, setFetchStage] = useState(null);
  const [fetchError, setFetchError] = useState(null);
  const [toast, setToast] = useState(null);
  const fetchRequestsRef = useRef(new Map());
  const activeFetchKeyRef = useRef(null);
  const fetchAttemptRef = useRef(0);
  const removedDownloadIdsRef = useRef(new Set());
  const downloadStatusesRef = useRef(new Map());
  const shellRef = useRef(null);
  const mainRef = useRef(null);
  const previousRouteViewRef = useRef(null);

  const searchParams = new URLSearchParams(location.search);
  const routeUrl = searchParams.get('url');
  const isFetchRoute = location.pathname === '/fetch';
  const isMediaRoute = location.pathname === '/preview' || location.pathname === '/configure';
  const activeMediaUrl = isFetchRoute || isMediaRoute ? routeUrl : null;
  const media = mediaRecord?.url === activeMediaUrl ? mediaRecord.data : null;
  const activeNav = location.pathname.startsWith('/downloads')
    ? 'queue'
    : location.pathname === '/history'
      ? 'history'
      : location.pathname === '/settings'
        ? 'settings'
        : 'home';
  const queueCount = downloads.filter((download) => ['active', 'paused', 'preparing'].includes(download.status)).length;
  const liveDownloadIds = downloads
    .filter((download) => download.status === 'active' || download.status === 'preparing')
    .map((download) => download.id)
    .sort()
    .join('|');
  const routeViewKey = location.pathname.startsWith('/downloads/')
    ? '/downloads'
    : location.pathname;

  const updateDownload = useCallback((download) => {
    const previousStatus = downloadStatusesRef.current.get(download.id);
    downloadStatusesRef.current.set(download.id, download.status);
    if (
      previousStatus
      && previousStatus !== 'done'
      && download.status === 'done'
      && settings?.notifications
      && 'Notification' in window
      && Notification.permission === 'granted'
    ) {
      try {
        new Notification('FETCHR download complete', { body: download.title });
      } catch {
        setToast('The download completed, but the browser could not show a notification.');
      }
    }
    setDownloads((current) => mergeDownloads(current, [download]));
  }, [settings?.notifications]);

  const removeDownloadFromState = useCallback((id) => {
    removedDownloadIdsRef.current.add(id);
    downloadStatusesRef.current.delete(id);
    setDownloads((current) => current.filter((download) => download.id !== id));
  }, []);

  const navigateWithTransition = useCallback((target, options) => {
    gsap.killTweensOf(mainRef.current);
    gsap.to(mainRef.current, {
      opacity: 0,
      y: 10,
      duration: 0.22,
      ease: 'power2.in',
      onComplete: () => {
        navigate(target, options);
        window.scrollTo?.(0, 0);
      },
    });
  }, [navigate]);

  useEffect(() => {
    let active = true;
    getSettings().then((nextSettings) => {
      if (active) setSettings(nextSettings);
    }).catch((error) => {
      if (active) setToast(error.message);
    });
    getHistory().then((nextHistory) => {
      if (active) setHistory(nextHistory);
    }).catch((error) => {
      if (active) setToast(error.message);
    });
    getDownloads().then((nextDownloads) => {
      if (!active) return;
      const remainingDownloads = nextDownloads.filter((download) => !removedDownloadIdsRef.current.has(download.id));
      remainingDownloads.forEach((download) => {
        if (!downloadStatusesRef.current.has(download.id)) {
          downloadStatusesRef.current.set(download.id, download.status);
        }
      });
      setDownloads((current) => mergeDownloads(current, remainingDownloads));
      setDownloadsLoaded(true);
    }).catch((error) => {
      if (!active) return;
      setDownloadsLoaded(true);
      setToast(error.message);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const theme = ['dark', 'light', 'system'].includes(settings?.theme) ? settings.theme : 'dark';
    document.documentElement.dataset.theme = theme;
  }, [settings?.theme]);

  useEffect(() => {
    if (!liveDownloadIds) return undefined;
    const sources = liveDownloadIds.split('|').map((id) => {
      const source = new EventSource(`/api/downloads/${encodeURIComponent(id)}/events`);
      source.onmessage = (event) => updateDownload(JSON.parse(event.data));
      return source;
    });
    return () => sources.forEach((source) => source.close());
  }, [liveDownloadIds, updateDownload]);

  useEffect(() => {
    if (!booted || !isMediaRoute) return undefined;
    if (!routeUrl) {
      setMediaRecord(null);
      navigate('/', { replace: true });
      return undefined;
    }

    const cachedMedia = readCachedMedia(routeUrl);
    if (cachedMedia) {
      setMediaRecord({ url: routeUrl, data: cachedMedia });
      return undefined;
    }

    const params = new URLSearchParams();
    params.set('url', routeUrl);
    params.set('next', location.pathname.slice(1));
    ['mode', 'quality', 'thumbnail'].forEach((key) => {
      const value = searchParams.get(key);
      if (value) params.set(key, value);
    });
    setMediaRecord(null);
    navigate({ pathname: '/fetch', search: `?${params.toString()}` }, { replace: true });
    return undefined;
  }, [booted, isMediaRoute, location.pathname, location.search, navigate, routeUrl]);

  useEffect(() => {
    if (!booted || !isFetchRoute) return undefined;
    const url = routeUrl;
    if (!url) {
      setFetching(false);
      setFetchStage(null);
      setFetchError('Add a media URL to start fetching.');
      return undefined;
    }

    const validationError = validateMediaUrl(url);
    if (validationError) {
      setFetching(false);
      setFetchStage(null);
      setFetchError(validationError);
      return undefined;
    }

    const attempt = searchParams.get('attempt') || '0';
    const requestKey = `${url}\n${attempt}`;
    activeFetchKeyRef.current = requestKey;
    let active = true;
    let completionTimer;
    setFetching(true);
    setFetchError(null);
    setFetchStage('initializing');

    let request = fetchRequestsRef.current.get(requestKey);
    if (!request) {
      request = fetchMediaInfo(url, (stage) => {
        if (activeFetchKeyRef.current === requestKey) setFetchStage(stage);
      });
      fetchRequestsRef.current.set(requestKey, request);
      if (fetchRequestsRef.current.size > 8) {
        const oldestKey = fetchRequestsRef.current.keys().next().value;
        if (oldestKey !== requestKey) fetchRequestsRef.current.delete(oldestKey);
      }
    }

    request.then((nextMedia) => {
      if (!active) return;
      setMediaRecord({ url, data: nextMedia });
      try {
        sessionStorage.setItem(mediaCacheKey(url), JSON.stringify({ url, media: nextMedia }));
      } catch {
        setToast('Media information could not be cached for this browser session.');
      }
      setFetchStage('completed');
      completionTimer = setTimeout(() => {
        if (!active) return;
        setFetching(false);
        setFetchStage(null);
        const nextRoute = searchParams.get('next') === 'configure' ? '/configure' : '/preview';
        const nextParams = new URLSearchParams();
        nextParams.set('url', url);
        ['mode', 'quality', ...(nextRoute === '/configure' ? ['thumbnail'] : [])].forEach((key) => {
          const value = searchParams.get(key);
          if (value) nextParams.set(key, value);
        });
        navigate({ pathname: nextRoute, search: `?${nextParams.toString()}` }, { replace: true });
      }, 360);
    }).catch((error) => {
      if (!active) return;
      setFetching(false);
      setFetchStage(null);
      setFetchError(error.message);
    });

    return () => {
      active = false;
      clearTimeout(completionTimer);
      if (activeFetchKeyRef.current === requestKey) {
        activeFetchKeyRef.current = null;
        setFetching(false);
        setFetchStage(null);
      }
    };
  }, [booted, isFetchRoute, location.pathname, location.search, navigate, routeUrl]);

  useEffect(() => {
    if (location.pathname !== '/fetch') setFetchError(null);
  }, [location.pathname]);

  useLayoutEffect(() => {
    if (!booted) return undefined;
    const ctx = gsap.context(() => {
      gsap
        .timeline({ defaults: { ease: 'power4.out' } })
        .from('.sidebar', { x: -48, opacity: 0, duration: 0.9 })
        .from('.sidebar__mark', { scale: 0, rotate: -120, duration: 0.9, ease: 'back.out(1.6)' }, '-=0.6')
        .from('.sidebar__item', { y: 18, opacity: 0, stagger: 0.07, duration: 0.6 }, '-=0.5')
        .from('.shell__main', { opacity: 0, y: 18, duration: 0.8 }, 0.1);
    }, shellRef);
    return () => ctx.revert();
  }, [booted]);

  useLayoutEffect(() => {
    if (!booted) return undefined;
    if (previousRouteViewRef.current === null) {
      previousRouteViewRef.current = routeViewKey;
      return undefined;
    }
    if (previousRouteViewRef.current === routeViewKey) return undefined;
    previousRouteViewRef.current = routeViewKey;
    gsap.killTweensOf(mainRef.current);
    const entrance = gsap.fromTo(mainRef.current, { opacity: 0, y: -10 }, {
      opacity: 1,
      y: 0,
      duration: 0.5,
      ease: 'power3.out',
      clearProps: 'transform',
    });
    window.scrollTo?.(0, 0);
    return () => entrance.kill();
  }, [booted, routeViewKey]);

  const handleFetch = (input) => {
    if (typeof input !== 'string') return;
    const url = input.trim();
    const validationError = validateMediaUrl(url);
    if (validationError) {
      setFetchError(validationError);
      return;
    }
    const params = new URLSearchParams();
    params.set('url', url);
    const currentAttempt = Number(searchParams.get('attempt')) || 0;
    fetchAttemptRef.current = Math.max(fetchAttemptRef.current, currentAttempt) + 1;
    params.set('attempt', String(fetchAttemptRef.current));
    if (isFetchRoute) {
      ['next', 'mode', 'quality', 'thumbnail'].forEach((key) => {
        const value = searchParams.get(key);
        if (value) params.set(key, value);
      });
    }
    const target = { pathname: '/fetch', search: `?${params.toString()}` };
    navigateWithTransition(target, { replace: isFetchRoute });
  };

  const handleQueued = useCallback((item) => {
    updateDownload(item);
    setDownloadsLoaded(true);
    navigateWithTransition('/downloads/active');
  }, [navigateWithTransition, updateDownload]);

  const handleNavigate = (id) => {
    const paths = {
      home: '/',
      queue: '/downloads/active',
      history: '/history',
      settings: '/settings',
    };
    if (paths[id]) navigateWithTransition(paths[id]);
  };

  const dashboard = (
    <Dashboard
      onFetch={handleFetch}
      fetching={isFetchRoute && fetching}
      fetchStage={isFetchRoute ? fetchStage : null}
      fetchError={fetchError}
      history={history}
      downloads={downloads}
      onOpenQueue={() => navigateWithTransition('/downloads/active')}
      initialUrl={isFetchRoute ? routeUrl || '' : ''}
    />
  );
  const mediaParams = new URLSearchParams(location.search);
  const configSearch = new URLSearchParams();
  if (routeUrl) configSearch.set('url', routeUrl);
  ['mode', 'quality', 'thumbnail'].forEach((key) => {
    const value = mediaParams.get(key);
    if (value) configSearch.set(key, value);
  });
  const downloadManager = (tab) => (
    <DownloadManager
      items={downloads}
      tab={tab}
      onTabChange={(nextTab) => navigate(`/downloads/${nextTab}`)}
      onDownloadUpdate={updateDownload}
      onDownloadRemove={removeDownloadFromState}
      loading={!downloadsLoaded}
    />
  );

  return (
    <>
      <div className="shell" ref={shellRef}>
        <AppSidebar active={activeNav} onNavigate={handleNavigate} queueCount={queueCount} />
        <main className="shell__main" ref={mainRef}>
          {booted && (
            <Routes>
              <Route path="/" element={dashboard} />
              <Route path="/home" element={<Navigate to="/" replace />} />
              <Route path="/fetch" element={dashboard} />
              <Route
                path="/preview"
                element={
                  <MediaPreview
                    media={media}
                    settings={settings}
                    onBack={() => navigateWithTransition('/', { replace: true })}
                    onContinue={(init) => {
                      const params = new URLSearchParams(configSearch);
                      params.set('mode', init.mode);
                      const quality = init.mode === 'audio'
                        ? init.quality?.id || settings?.defaultAudioQuality || media?.audio?.[0]?.id
                        : init.quality?.id;
                      if (quality) params.set('quality', quality);
                      navigateWithTransition({ pathname: '/configure', search: `?${params.toString()}` });
                    }}
                  />
                }
              />
              <Route
                path="/configure"
                element={
                  <DownloadConfig
                    media={media}
                    settings={settings}
                    onBack={() => navigateWithTransition({ pathname: '/preview', search: `?${configSearch.toString()}` }, { replace: true })}
                    onQueued={handleQueued}
                  />
                }
              />
              <Route path="/downloads" element={<Navigate to="/downloads/active" replace />} />
              <Route path="/downloads/all" element={downloadManager('all')} />
              <Route path="/downloads/active" element={downloadManager('active')} />
              <Route path="/downloads/completed" element={downloadManager('completed')} />
              <Route path="/downloads/failed" element={downloadManager('failed')} />
              <Route path="/history" element={<History initialItems={history} onHistoryChange={setHistory} onDownloadRemove={removeDownloadFromState} />} />
              <Route path="/settings" element={<Settings initialSettings={settings} onSettingsChange={setSettings} />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </main>
      </div>

      <LiquidCursor />
      {toast && <Toast message={toast} onDone={() => setToast(null)} />}
      {!booted && <LoadingScreen onDone={() => setBooted(true)} />}
    </>
  );
}
