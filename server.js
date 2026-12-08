import express from 'express';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync, statSync, lstatSync, unlinkSync, readdirSync } from 'node:fs';
import { dirname, join, resolve, basename, relative, isAbsolute, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import os from 'node:os';
import crypto from 'node:crypto';

const app = express();
app.use(express.json({ limit: '1mb' }));

const projectRoot = dirname(fileURLToPath(import.meta.url));
const projectDownloadsPath = join(projectRoot, 'downloads');
const dataDir = join(os.homedir(), '.fetchr');
const settingsFile = join(dataDir, 'settings.json');
const historyFile = join(dataDir, 'history.json');
const downloadsFile = join(dataDir, 'downloads.json');
mkdirSync(dataDir, { recursive: true });

const defaultSettings = {
  downloadPath: projectDownloadsPath,
  defaultType: 'video',
  defaultVideoQuality: '1080',
  defaultAudioQuality: 'mp3-320',
  saveThumbnails: false,
  theme: 'dark',
  concurrent: 3,
  notifications: true,
};

const readJson = (file, fallback) => {
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return fallback; }
};
const writeJson = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2), 'utf8');
const writeAtomicJson = (file, value) => {
  const temporaryFile = `${file}.tmp`;
  writeFileSync(temporaryFile, JSON.stringify(value, null, 2), 'utf8');
  renameSync(temporaryFile, file);
};

const storedSettings = readJson(settingsFile, {});
const legacyDownloadPath = join(os.homedir(), 'Downloads', 'FETCHR');
if (storedSettings.downloadPath && resolve(storedSettings.downloadPath) === resolve(legacyDownloadPath)) {
  storedSettings.downloadPath = projectDownloadsPath;
  writeJson(settingsFile, { ...defaultSettings, ...storedSettings });
}
let settings = { ...defaultSettings, ...storedSettings };
mkdirSync(projectDownloadsPath, { recursive: true });
let history = readJson(historyFile, []);
const storedDownloads = readJson(downloadsFile, []);
const downloads = new Map(
  (Array.isArray(storedDownloads) ? storedDownloads : [])
    .filter((item) => item && typeof item.id === 'string')
    .map((item) => [item.id, item])
);
const subscribers = new Map();
let dispatchQueuedDownloads = () => {};
const publicItem = (item) => {
  const { child, retryPayload, runId, taskArgs, ...publicData } = item;
  return { ...publicData, canRetry: Boolean(retryPayload) };
};
const persistDownloads = () => writeAtomicJson(downloadsFile, [...downloads.values()].map(({ child, taskArgs, ...item }) => item));

let queueNeedsPersistence = false;
for (const entry of history) {
  if ((entry.format !== 'MP4' && entry.format !== 'MP3') || !entry.filePath) continue;
  const id = entry.downloadId || `history-${entry.id}`;
  if (downloads.has(id)) continue;
  downloads.set(id, {
    id,
    title: entry.title,
    format: `${entry.format} · ${entry.quality}`,
    status: 'done',
    progress: 100,
    speed: '—',
    eta: '—',
    size: entry.size,
    done: entry.size,
    thumb: entry.thumb || '',
    source: entry.source,
    filePath: entry.filePath,
    error: null,
    updatedAt: Date.now(),
  });
  queueNeedsPersistence = true;
}

for (const item of downloads.values()) {
  if (item.status === 'active' || item.status === 'paused' || item.status === 'preparing') {
    Object.assign(item, {
      status: 'failed',
      error: 'Download interrupted because FETCHR restarted. Start it again.',
      speed: '—',
      eta: '—',
      updatedAt: Date.now(),
    });
    queueNeedsPersistence = true;
  }
}
if (queueNeedsPersistence) persistDownloads();

const syncThumbnailHistory = () => {
  const knownPaths = new Set(
    history
      .filter((item) => item.format === 'Thumbnail' && item.filePath)
      .map((item) => resolve(item.filePath))
  );
  const discovered = [];

  history.forEach((item) => {
    if (item.format === 'Thumbnail' || item.thumbnailHistoryHidden || !item.filePath) return;
    const thumbnailPath = item.thumbnailPath || join(
      dirname(resolve(item.filePath)),
      `${basename(item.filePath, extname(item.filePath))}.jpg`
    );
    if (!existsSync(thumbnailPath)) return;
    const resolvedPath = resolve(thumbnailPath);
    if (knownPaths.has(resolvedPath)) return;
    const fileInfo = statSync(resolvedPath);
    if (!fileInfo.isFile()) return;

    discovered.push({
      id: `thumbnail-${item.id}`,
      mediaId: item.id,
      title: item.title,
      file: basename(resolvedPath),
      filePath: resolvedPath,
      date: item.date,
      format: 'Thumbnail',
      quality: 'JPG',
      size: bytes(fileInfo.size),
      source: item.source,
      thumb: item.thumb || '',
    });
    knownPaths.add(resolvedPath);
  });

  if (discovered.length) {
    history = [...discovered, ...history];
    writeJson(historyFile, history);
  }
};

const safeTitle = (title) => (title || 'fetchr-download')
  .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
  .replace(/\s+/g, ' ')
  .trim()
  .slice(0, 180) || 'fetchr-download';

const validateUrl = (value) => {
  let url;
  try { url = new URL(value); } catch { throw new Error('Enter a valid media URL.'); }
  if (!/^https?:$/.test(url.protocol)) throw new Error('Only HTTP or HTTPS links are supported.');
  const host = url.hostname.toLowerCase();
  if (!host.includes('youtube.com') && !host.includes('youtu.be') && !host.includes('instagram.com')) {
    throw new Error('This platform is not supported. Use a YouTube or public Instagram link.');
  }
  return url.toString();
};

const runProcess = (args, onData) => new Promise((resolvePromise, reject) => {
  const child = spawn('yt-dlp', args, { windowsHide: true });
  let stdout = '';
  let stderr = '';
  child.stdout.on('data', (chunk) => {
    const text = chunk.toString();
    stdout += text;
    onData?.(text);
  });
  child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
  child.on('error', (error) => reject(error));
  child.on('close', (code) => code === 0 ? resolvePromise(stdout) : reject(new Error(stderr || `yt-dlp exited with code ${code}`)));
});

const publicError = (error) => {
  const message = String(error?.message || error);
  if (/ffmpeg|FFmpeg/i.test(message)) return 'FFmpeg is required for this download. Install FFmpeg and try again.';
  if (/yt-dlp|ENOENT/i.test(message)) return 'The downloader dependency is unavailable. Restart FETCHR after installing yt-dlp.';
  if (/private|login|sign in|not available|removed/i.test(message)) return 'This media is private, unavailable, or restricted by the source.';
  if (/network|timed out|timeout|connection/i.test(message)) return 'A network problem interrupted the request. Check your connection and try again.';
  if (/disk|space|ENOSPC/i.test(message)) return 'There is not enough disk space to complete this download.';
  if (/permission|EACCES|EPERM/i.test(message)) return 'FETCHR cannot write to the selected destination. Choose another folder.';
  return 'The media could not be processed. Check the link and try again.';
};

const formatDuration = (seconds) => {
  if (!Number.isFinite(seconds)) return '—';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
};

const bytes = (value) => {
  if (!Number.isFinite(value) || value <= 0) return 'Size varies';
  const units = ['B', 'KB', 'MB', 'GB'];
  let index = 0;
  let size = value;
  while (size >= 1024 && index < units.length - 1) { size /= 1024; index++; }
  return `${size >= 10 || index === 0 ? size.toFixed(0) : size.toFixed(1)} ${units[index]}`;
};

const emit = (id, patch, runId) => {
  const item = downloads.get(id);
  if (!item || (runId && item.runId !== runId)) return;
  Object.assign(item, patch);
  item.updatedAt = Math.max(Date.now(), (item.updatedAt || 0) + 1);
  try {
    persistDownloads();
  } catch (error) {
    console.error(`Could not persist the download queue: ${error.message}`);
  }
  for (const response of subscribers.get(id) || []) {
    response.write(`data: ${JSON.stringify(publicItem(item))}\n\n`);
  }
};

app.get('/api/deps', (_req, res) => {
  res.json({
    ytDlp: existsSync(join(process.env.LOCALAPPDATA || '', 'Programs', 'Python', 'Scripts', 'yt-dlp.exe')) || true,
    ffmpeg: !!process.env.PATH?.toLowerCase().includes('ffmpeg'),
  });
});

app.get('/api/settings', (_req, res) => res.json(settings));
app.put('/api/settings', (req, res) => {
  const allowed = ['downloadPath', 'defaultType', 'defaultVideoQuality', 'defaultAudioQuality', 'saveThumbnails', 'theme', 'concurrent', 'notifications'];
  if (Object.hasOwn(req.body, 'downloadPath') && (typeof req.body.downloadPath !== 'string' || !req.body.downloadPath.trim())) {
    return res.status(400).json({ error: 'Choose a valid download location.' });
  }
  for (const key of allowed) if (Object.hasOwn(req.body, key)) settings[key] = req.body[key];
  settings.concurrent = Math.max(1, Math.min(6, Number(settings.concurrent) || 3));
  if (typeof settings.downloadPath === 'string') {
    settings.downloadPath = resolve(settings.downloadPath.trim());
  }
  writeJson(settingsFile, settings);
  dispatchQueuedDownloads();
  res.json(settings);
});

app.get('/api/history', (_req, res) => {
  syncThumbnailHistory();
  res.json(history);
});

const resolveManagedDownloadPath = (filePath) => {
  if (!filePath || typeof filePath !== 'string' || !isAbsolute(filePath)) {
    return { status: 400, error: 'A valid absolute file path is required.' };
  }
  const resolvedPath = resolve(filePath);
  const allowedRoots = [
    projectDownloadsPath,
    settings.downloadPath,
    ...history.map((item) => item.filePath).filter(Boolean).map((path) => dirname(resolve(path))),
    ...[...downloads.values()].flatMap((item) => [
      item.filePath && dirname(resolve(item.filePath)),
      item.retryPayload?.destination,
    ]).filter(Boolean),
  ];
  const isAllowed = allowedRoots.some((root) => {
    const rel = relative(resolve(root), resolvedPath);
    return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
  });
  if (!isAllowed) return { status: 403, error: 'This file is outside FETCHR download locations.' };
  return { path: resolvedPath };
};

const removeManagedFiles = (filePaths) => {
  const paths = [...new Set(filePaths.filter(Boolean).map((path) => resolveManagedDownloadPath(path)))];
  const invalidPath = paths.find((path) => path.error);
  if (invalidPath) throw new Error(invalidPath.error);
  for (const { path } of paths) {
    if (!existsSync(path)) continue;
    const info = lstatSync(path);
    if (!info.isFile() && !info.isSymbolicLink()) {
      throw new Error('A download path points to a folder, not a file.');
    }
    unlinkSync(path);
  }
};

app.delete('/api/history/:id', (req, res) => {
  const removed = history.find((item) => item.id === req.params.id);
  if (removed) {
    const relatedEntries = removed.format === 'MP4' || removed.format === 'MP3'
      ? history.filter((item) => item.id === removed.id || item.mediaId === removed.id)
      : [removed];
    const queueItem = removed.format === 'MP4' || removed.format === 'MP3'
      ? downloads.get(removed.downloadId || `history-${removed.id}`)
      : null;
    const filePaths = relatedEntries.map((item) => item.filePath);
    if (removed.thumbnailPath) filePaths.push(removed.thumbnailPath);
    if (queueItem?.filePath) filePaths.push(queueItem.filePath);
    try {
      removeManagedFiles(filePaths);
    } catch (error) {
      console.error(`Could not delete files for history entry ${req.params.id}: ${error.message}`);
      return res.status(500).json({ error: 'FETCHR could not delete the downloaded file. Check its permissions and try again.' });
    }
  }
  const previousHistory = history;
  const removedQueueItem = removed && (removed.format === 'MP4' || removed.format === 'MP3')
    ? downloads.get(removed.downloadId || `history-${removed.id}`)
    : null;
  let removedDownloadId = null;
  if (removed?.format === 'Thumbnail' && removed.mediaId) {
    history = history.map((item) => item.id === removed.mediaId
      ? { ...item, thumbnailHistoryHidden: true }
      : item);
  }
  if (removed && (removed.format === 'MP4' || removed.format === 'MP3')) {
    removedDownloadId = removed.downloadId || `history-${removed.id}`;
    downloads.delete(removedDownloadId);
    history = history.filter((item) => item.id !== req.params.id && item.mediaId !== req.params.id);
  } else {
    history = history.filter((item) => item.id !== req.params.id);
  }
  const removedHistoryIds = previousHistory
    .filter((item) => !history.some((remaining) => remaining.id === item.id))
    .map((item) => item.id);
  try {
    writeAtomicJson(historyFile, history);
    if (removedDownloadId) persistDownloads();
  } catch (error) {
    history = previousHistory;
    if (removedQueueItem) downloads.set(removedQueueItem.id, removedQueueItem);
    try {
      writeAtomicJson(historyFile, history);
      if (removedDownloadId) persistDownloads();
    } catch (rollbackError) {
      console.error(`Could not restore history after deletion failed: ${rollbackError.message}`);
    }
    console.error(`Could not remove history entry ${req.params.id}: ${error.message}`);
    return res.status(500).json({ error: 'FETCHR could not update history. Check local storage permissions.' });
  }
  res.json({ removedDownloadId, removedHistoryIds });
});

app.post('/api/info', async (req, res) => {
  let url;
  try { url = validateUrl(req.body?.url); } catch (error) { return res.status(400).json({ error: error.message }); }
  try {
    const output = await runProcess(['--dump-single-json', '--no-warnings', '--no-playlist', url]);
    const info = JSON.parse(output);
    const host = new URL(url).hostname.toLowerCase();
    const source = host.includes('instagram') ? 'instagram' : 'youtube';
    const heights = new Set();
    for (const format of info.formats || []) {
      if (Number.isInteger(format.height) && format.height >= 360 && format.vcodec !== 'none') heights.add(format.height);
    }
    const qualityMap = [
      [2160, '4K', '3840 × 2160'],
      [1440, '1440p', '2560 × 1440'],
      [1080, '1080p', '1920 × 1080'],
      [720, '720p', '1280 × 720'],
      [480, '480p', '854 × 480'],
      [360, '360p', '640 × 360'],
    ];
    const videoQualities = qualityMap
      .filter(([height]) => heights.has(height))
      .map(([height, label, res]) => {
        const available = (info.formats || []).filter((format) => format.height === height && format.vcodec !== 'none');
        const size = available.reduce((largest, format) => Math.max(largest, format.filesize || format.filesize_approx || 0), 0);
        return { id: String(height), label, res, size: size ? bytes(size) : 'Size varies', codec: available[0]?.vcodec?.split('.')[0]?.toUpperCase() || 'Available', height };
      });
    const media = {
      id: info.id,
      title: info.title || 'Untitled media',
      source,
      creator: info.uploader || info.channel || info.owner_username || 'Unknown creator',
      subscribers: info.channel_follower_count ? `${Intl.NumberFormat().format(info.channel_follower_count)} followers` : '',
      duration: formatDuration(info.duration),
      views: Number.isFinite(info.view_count) ? `${Intl.NumberFormat().format(info.view_count)} views` : '',
      published: info.upload_date ? `Published ${info.upload_date.replace(/(\d{4})(\d{2})(\d{2})/, '$1-$2-$3')}` : '',
      thumb: info.thumbnail || (info.thumbnails?.at(-1)?.url) || '',
      videoQualities,
      audio: [
        { id: 'mp3-320', label: 'MP3 · 320 kbps', size: 'Size varies', bitrate: '320K' },
        { id: 'mp3-192', label: 'MP3 · 192 kbps', size: 'Size varies', bitrate: '192K' },
        { id: 'mp3-128', label: 'MP3 · 128 kbps', size: 'Size varies', bitrate: '128K' },
      ],
      rawUrl: url,
    };
    res.json(media);
  } catch (error) {
    res.status(422).json({ error: publicError(error) });
  }
});

app.get('/api/downloads', (_req, res) => res.json([...downloads.values()].map(publicItem)));
app.get('/api/downloads/:id/events', (req, res) => {
  const id = req.params.id;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();
  const list = subscribers.get(id) || new Set();
  list.add(res);
  subscribers.set(id, list);
  const item = downloads.get(id);
  if (item) res.write(`data: ${JSON.stringify(publicItem(item))}\n\n`);
  req.on('close', () => { list.delete(res); });
});

const runningDownloadCount = () => [...downloads.values()]
  .filter((item) => item.status === 'active' && item.child && item.child.exitCode === null)
  .length;

const launchDownloadJob = (item) => {
  const { id, runId, retryPayload: payload } = item;
  if (!payload || !item.taskArgs || downloads.get(id)?.runId !== runId) return;

  const destination = dirname(item.filePath);
  const filename = safeTitle(payload.filename || item.title);
  const mode = payload.mode === 'audio' ? 'audio' : 'video';
  const quality = payload.quality;
  const saveThumbnail = Boolean(payload.saveThumbnail);
  emit(id, { status: 'active', speed: 'Starting…', eta: '—' }, runId);
  const child = spawn('yt-dlp', item.taskArgs, { windowsHide: true });
  item.child = child;
  let lastPercent = 0;
  let stderr = '';
  let finalized = false;
  const finalize = () => {
    if (finalized) return;
    finalized = true;
    item.child = null;
    dispatchQueuedDownloads();
  };

  child.stdout.on('data', (chunk) => {
    const text = chunk.toString();
    const progress = text.match(/(\d+(?:\.\d+)?)% of\s+(?:~\s*)?([\d.]+\s*[KMGT]?i?B)/i);
    if (!progress) return;
    lastPercent = Math.min(100, Number(progress[1]));
    const sizeMatch = text.match(/of\s+(?:~\s*)?([\d.]+\s*[KMGT]?i?B)/i);
    const speedMatch = text.match(/at\s+([\d.]+\s*[KMGT]?i?B\/s)/i);
    const etaMatch = text.match(/ETA\s+(\S+)/i);
    emit(id, {
      progress: lastPercent,
      size: sizeMatch?.[1] || item.size,
      done: `${(lastPercent * 0.01 * (parseFloat(sizeMatch?.[1]) || 0)).toFixed(1)} ${sizeMatch?.[1]?.replace(/[\d.]/g, '').trim() || ''}`.trim(),
      speed: speedMatch?.[1] || 'Calculating',
      eta: etaMatch?.[1] || '—',
    }, runId);
  });
  child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
  child.on('error', () => {
    emit(id, { status: 'failed', error: 'The downloader dependency is unavailable.' }, runId);
    finalize();
  });
  child.on('close', (code) => {
    if (finalized) return;
    if (downloads.get(id)?.runId !== runId) {
      finalize();
      return;
    }
    if (code === 0) {
      let outputPath = item.filePath;
      if (existsSync(destination)) {
        const candidates = [];
        readdirSync(destination).forEach((name) => {
          if (name.startsWith(filename + '.')) {
            const full = join(destination, name);
            const stat = statSync(full);
            if (stat.isFile() && /\.(mp4|mp3|mkv|webm)$/i.test(name)) candidates.push({ full, mtimeMs: stat.mtimeMs });
          }
        });
        candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
        if (candidates[0]) outputPath = candidates[0].full;
      }
      let fileSize = 0;
      try { fileSize = statSync(outputPath).size; } catch {}
      emit(id, { status: 'done', progress: 100, speed: '—', eta: '—', size: bytes(fileSize), done: bytes(fileSize), filePath: outputPath }, runId);
      const entry = { id: crypto.randomUUID(), downloadId: id, title: item.title, file: basename(outputPath), filePath: outputPath, date: new Date().toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }), format: mode === 'audio' ? 'MP3' : 'MP4', quality: mode === 'audio' ? payload?.bitrate || '192 kbps' : `${quality?.label || `${quality?.height || quality?.id}p`}`, size: bytes(fileSize), source: payload?.source || 'youtube', thumb: payload?.thumbnail || '' };
      const newEntries = [entry];
      const thumbnailPath = join(destination, `${filename}.jpg`);
      if (saveThumbnail && existsSync(thumbnailPath)) {
        const thumbnailInfo = statSync(thumbnailPath);
        if (thumbnailInfo.isFile()) {
          entry.thumbnailPath = thumbnailPath;
          newEntries.unshift({
            id: `thumbnail-${entry.id}`,
            mediaId: entry.id,
            title: item.title,
            file: basename(thumbnailPath),
            filePath: thumbnailPath,
            date: entry.date,
            format: 'Thumbnail',
            quality: 'JPG',
            size: bytes(thumbnailInfo.size),
            source: entry.source,
            thumb: entry.thumb,
          });
        }
      }
      history.unshift(...newEntries);
      writeJson(historyFile, history);
    } else if (item.status !== 'cancelled') {
      emit(id, { status: 'failed', error: publicError(stderr) }, runId);
    }
    finalize();
  });
};

dispatchQueuedDownloads = () => {
  const waiting = [...downloads.values()]
    .filter((item) => item.status === 'preparing' && item.taskArgs)
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  while (waiting.length && runningDownloadCount() < settings.concurrent) {
    launchDownloadJob(waiting.shift());
  }
};

const startDownloadJob = (payload, existingItem = null) => {
  let url;
  try { url = validateUrl(payload?.url); } catch (error) { return { status: 400, error: error.message }; }
  const mode = payload?.mode === 'audio' ? 'audio' : 'video';
  const quality = payload?.quality;
  const saveThumbnail = Boolean(payload?.saveThumbnail);
  const title = safeTitle(payload?.title);
  const destination = resolve(String(payload?.destination || settings.downloadPath));
  try {
    mkdirSync(destination, { recursive: true });
  } catch (error) {
    return { status: 400, error: publicError(error) };
  }
  const id = existingItem?.id || crypto.randomUUID();
  const runId = crypto.randomUUID();
  const extension = mode === 'audio' ? 'mp3' : 'mp4';
  const filename = safeTitle(payload?.filename || title);
  const outputTemplate = join(destination, `${filename}.%(ext)s`);
  const args = ['--no-playlist', '--newline', '--no-warnings', '-o', outputTemplate];
  if (mode === 'audio') {
    args.push('-x', '--audio-format', 'mp3', '--audio-quality', payload?.bitrate || '192K');
  } else {
    const height = Number(quality?.height || quality?.id);
    if (!height || height < 360) return { status: 400, error: 'Choose a valid available video quality.' };
    args.push('-f', `bv*[height=${height}]+ba/b[height=${height}]`, '--merge-output-format', 'mp4');
  }
  if (saveThumbnail) args.push('--write-thumbnail', '--convert-thumbnails', 'jpg');
  args.push(url);

  const item = {
    ...existingItem,
    id, title, format: mode === 'audio' ? `MP3 · ${String(payload?.bitrate || '192K').replace(/K$/i, ' kbps')}` : `MP4 · ${quality?.label || `${quality?.height || quality?.id}p`}`,
    status: 'preparing', progress: 0, speed: 'Waiting for a download slot', eta: '—',
    size: 'Calculating', done: '0 B', thumb: payload?.thumbnail || '', source: payload?.source || 'youtube',
    filePath: join(destination, `${filename}.${extension}`), error: null, updatedAt: Date.now(),
    createdAt: existingItem?.createdAt || Date.now(),
    retryPayload: { ...payload, url },
    taskArgs: args,
    runId,
  };
  const previousItem = downloads.get(id);
  downloads.set(id, item);
  try {
    persistDownloads();
  } catch (error) {
    if (previousItem) downloads.set(id, previousItem);
    else downloads.delete(id);
    console.error(`Could not persist new download ${id}: ${error.message}`);
    return { status: 500, error: 'FETCHR could not save the download queue. Check local storage permissions.' };
  }

  if (runningDownloadCount() < settings.concurrent) launchDownloadJob(item);
  return { status: 202, item };
};

app.post('/api/downloads', (req, res) => {
  const result = startDownloadJob(req.body);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.status(result.status).json(publicItem(result.item));
});

app.post('/api/downloads/:id/retry', (req, res) => {
  const item = downloads.get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Download not found.' });
  if (item.status !== 'failed' && item.status !== 'cancelled') {
    return res.status(409).json({ error: 'Only failed or cancelled downloads can be retried.' });
  }
  if (!item.retryPayload) {
    return res.status(409).json({ error: 'This older download has no saved source details and cannot be retried.' });
  }
  const result = startDownloadJob(item.retryPayload, item);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.status(result.status).json(publicItem(result.item));
});

app.delete('/api/downloads/:id', (req, res) => {
  const item = downloads.get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Download not found.' });
  if (item.status === 'active' || item.status === 'paused' || item.status === 'preparing') {
    return res.status(409).json({ error: 'Cancel the active download before removing it.' });
  }
  const matchingHistory = item.status === 'done'
    ? history.filter((entry) => entry.downloadId === item.id || entry.id === item.id.replace(/^history-/, ''))
    : [];
  const mediaIds = new Set(matchingHistory.map((entry) => entry.id));
  const linkedHistory = item.status === 'done'
    ? history.filter((entry) => mediaIds.has(entry.id) || mediaIds.has(entry.mediaId))
    : [];
  const filesToDelete = item.filePath ? [item.filePath] : [];
  if (item.filePath && (item.status === 'failed' || item.status === 'cancelled')) {
    filesToDelete.push(`${item.filePath}.part`, `${item.filePath}.ytdl`);
    if (item.retryPayload?.saveThumbnail) {
      const thumbnailPath = join(
        dirname(item.filePath),
        `${safeTitle(item.retryPayload.filename || item.title)}.jpg`
      );
      filesToDelete.push(thumbnailPath, `${thumbnailPath}.part`);
    }
  }
  linkedHistory.forEach((entry) => {
    if (entry.filePath) filesToDelete.push(entry.filePath);
    if (entry.thumbnailPath) filesToDelete.push(entry.thumbnailPath);
  });
  try {
    removeManagedFiles(filesToDelete);
  } catch (error) {
    console.error(`Could not delete files for download ${item.id}: ${error.message}`);
    return res.status(500).json({ error: 'FETCHR could not delete the downloaded file. Check its permissions and try again.' });
  }
  const previousHistory = history;
  downloads.delete(req.params.id);
  if (item.status === 'done') {
    history = history.filter((entry) => !mediaIds.has(entry.id) && !mediaIds.has(entry.mediaId));
  }
  try {
    persistDownloads();
    if (item.status === 'done') writeAtomicJson(historyFile, history);
  } catch (error) {
    downloads.set(item.id, item);
    history = previousHistory;
    try {
      persistDownloads();
      if (item.status === 'done') writeAtomicJson(historyFile, history);
    } catch (rollbackError) {
      console.error(`Could not restore download ${item.id} after removal failed: ${rollbackError.message}`);
    }
    console.error(`Could not persist removal of download ${item.id}: ${error.message}`);
    return res.status(500).json({ error: 'FETCHR could not update the download queue. Check local storage permissions.' });
  }
  res.status(204).end();
});

app.post('/api/downloads/:id/cancel', (req, res) => {
  const item = downloads.get(req.params.id);
  if (!item) return res.status(404).json({ error: 'Download not found.' });
  const isRunning = Boolean(item.child && item.child.exitCode === null);
  item.child?.kill();
  emit(req.params.id, { status: 'cancelled', error: null });
  if (!isRunning) dispatchQueuedDownloads();
  res.json(publicItem(item));
});

const validateStoredFilePath = (filePath) => {
  if (!filePath || typeof filePath !== 'string') return { status: 400, error: 'No file path was provided.' };
  const managedPath = resolveManagedDownloadPath(filePath);
  if (managedPath.error) return { status: managedPath.status, error: managedPath.error };
  if (!existsSync(managedPath.path)) return { status: 404, error: 'The downloaded file no longer exists.' };
  return managedPath;
};

const launchDetached = (command, args, res) => {
  const child = spawn(command, args, { detached: true, stdio: 'ignore' });
  child.once('error', () => {
    if (!res.headersSent) res.status(500).json({ error: 'FETCHR could not open the requested file or folder.' });
  });
  child.once('spawn', () => {
    child.unref();
    res.status(204).end();
  });
};

app.post('/api/open', (req, res) => {
  const validated = validateStoredFilePath(req.body?.path);
  if (validated.error) return res.status(validated.status).json({ error: validated.error });
  const opener = process.platform === 'win32'
    ? join(process.env.WINDIR || 'C:\\Windows', 'explorer.exe')
    : process.platform === 'darwin' ? 'open' : 'xdg-open';
  launchDetached(opener, [validated.path], res);
});

app.post('/api/reveal', (req, res) => {
  const validated = validateStoredFilePath(req.body?.path);
  if (validated.error) return res.status(validated.status).json({ error: validated.error });
  const command = process.platform === 'win32'
    ? join(process.env.WINDIR || 'C:\\Windows', 'explorer.exe')
    : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args = process.platform === 'win32'
    ? ['/select,', validated.path]
    : process.platform === 'darwin'
      ? ['-R', validated.path]
      : [dirname(validated.path)];
  launchDetached(command, args, res);
});

app.use(express.static(join(projectRoot, 'dist')));
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path === '/api' || req.path.startsWith('/api/')) return next();
  res.sendFile(join(projectRoot, 'dist', 'index.html'), (error) => {
    if (error) next(error);
  });
});
app.listen(Number(process.env.PORT || 8787), '127.0.0.1', () => {
  console.log(`FETCHR API listening at http://127.0.0.1:${process.env.PORT || 8787}`);
});
