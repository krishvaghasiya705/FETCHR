const request = async (path, options) => {
  const response = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });
  if (!response.ok) {
    let message = 'The request could not be completed.';
    try {
      const body = await response.json();
      message = body.error || message;
    } catch {}
    throw new Error(message);
  }
  if (response.status === 204) return null;
  return response.json();
};

export const fetchMediaInfo = async (url, onStage) => {
  onStage?.('connecting');
  const stageTimer = setTimeout(() => onStage?.('extracting'), 700);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 120000);
  let response;
  try {
    response = await fetch('/api/info', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('The request timed out. Check your connection and retry.');
    if (error instanceof TypeError) throw new Error('FETCHR could not connect to its local service. Make sure the backend is running and retry.');
    throw error;
  } finally {
    clearTimeout(stageTimer);
    clearTimeout(timeout);
  }

  onStage?.('processing');
  if (!response.ok) {
    let message = 'The request could not be completed.';
    try {
      const body = await response.json();
      message = body.error || message;
    } catch {}
    throw new Error(message);
  }
  return response.json();
};

export const getSettings = () => request('/api/settings');
export const updateSettings = (settings) => request('/api/settings', {
  method: 'PUT',
  body: JSON.stringify(settings),
});

export const getHistory = () => request('/api/history');
export const removeHistory = (id) => request(`/api/history/${encodeURIComponent(id)}`, { method: 'DELETE' });

export const getDownloads = () => request('/api/downloads');
export const startDownload = (payload) => request('/api/downloads', {
  method: 'POST',
  body: JSON.stringify(payload),
});
export const retryDownload = (id) => request(`/api/downloads/${encodeURIComponent(id)}/retry`, { method: 'POST' });
export const removeDownload = (id) => request(`/api/downloads/${encodeURIComponent(id)}`, { method: 'DELETE' });
export const cancelDownload = (id) => request(`/api/downloads/${encodeURIComponent(id)}/cancel`, { method: 'POST' });
export const openDownloadedFile = (path) => request('/api/open', {
  method: 'POST',
  body: JSON.stringify({ path }),
});
export const revealDownloadedFile = (path) => request('/api/reveal', {
  method: 'POST',
  body: JSON.stringify({ path }),
});
