// MOCK DATA ONLY. Replace with real data sources when wiring backend functionality.

export const thumb = (seed, w = 640, h = 360) =>
  `https://picsum.photos/seed/${seed}/${w}/${h}`;

export const recentMedia = [
  { id: 'r1', title: 'Hollow Light — Studio Session', source: 'youtube', creator: 'Ember Lane', duration: '12:48', thumb: thumb('fetchr-a1'), accent: 'lime' },
  { id: 'r2', title: 'Night Transit Diary #4', source: 'instagram', creator: 'mira.frames', duration: '0:42', thumb: thumb('fetchr-a2', 480, 854), accent: 'blue' },
  { id: 'r3', title: 'Concrete Silence (Full Film)', source: 'youtube', creator: 'Oslo Atlas', duration: '38:02', thumb: thumb('fetchr-a3'), accent: 'lime' },
  { id: 'r4', title: 'Shorts: Color Study 07', source: 'youtube', creator: 'Pigment Labs', duration: '0:58', thumb: thumb('fetchr-a4', 480, 854), accent: 'blue' },
  { id: 'r5', title: 'Sundown Frequencies', source: 'youtube', creator: 'Vela Sound', duration: '4:31', thumb: thumb('fetchr-a5'), accent: 'lime' },
];

export const downloadQueue = [
  { id: 'd1', title: 'Hollow Light — Studio Session', format: 'MP4 · 1080p', status: 'active', progress: 64, speed: '8.4 MB/s', eta: '00:41', size: '412 MB', done: '264 MB', thumb: thumb('fetchr-a1', 160, 96) },
  { id: 'd2', title: 'Night Transit Diary #4', format: 'MP3 · 320kbps', status: 'paused', progress: 22, speed: '—', eta: '—', size: '9.8 MB', done: '2.2 MB', thumb: thumb('fetchr-a2', 160, 96) },
  { id: 'd3', title: 'Concrete Silence (Full Film)', format: 'MP4 · 4K', status: 'active', progress: 91, speed: '11.2 MB/s', eta: '00:09', size: '2.1 GB', done: '1.9 GB', thumb: thumb('fetchr-a3', 160, 96) },
  { id: 'd4', title: 'Shorts: Color Study 07', format: 'MP4 · 720p', status: 'failed', progress: 37, speed: '—', eta: '—', size: '38 MB', done: '14 MB', thumb: thumb('fetchr-a4', 160, 96), error: 'Stream unavailable' },
  { id: 'd5', title: 'Sundown Frequencies', format: 'Thumbnail · JPG', status: 'done', progress: 100, speed: '—', eta: '—', size: '1.2 MB', done: '1.2 MB', thumb: thumb('fetchr-a5', 160, 96) },
];

export const historyItems = [
  { id: 'h1', title: 'Hollow Light — Studio Session', file: 'hollow-light-studio.mp4', date: 'Dec 06, 2026', format: 'MP4', quality: '1080p', size: '412 MB', source: 'youtube', thumb: thumb('fetchr-h1') },
  { id: 'h2', title: 'Sundown Frequencies', file: 'sundown-frequencies.mp3', date: 'Dec 05, 2026', format: 'MP3', quality: '320 kbps', size: '11.4 MB', source: 'youtube', thumb: thumb('fetchr-h2') },
  { id: 'h3', title: 'Night Transit Diary #4', file: 'night-transit-04.mp4', date: 'Dec 03, 2026', format: 'MP4', quality: '720p', size: '24 MB', source: 'instagram', thumb: thumb('fetchr-h3', 480, 854) },
  { id: 'h4', title: 'Oslo Harbor, Winter Cut', file: 'oslo-harbor-winter.mp4', date: 'Nov 28, 2026', format: 'MP4', quality: '4K', size: '1.7 GB', source: 'youtube', thumb: thumb('fetchr-h4') },
  { id: 'h5', title: 'Color Study 06', file: 'color-study-06.jpg', date: 'Nov 22, 2026', format: 'Thumbnail', quality: 'JPG', size: '640 KB', source: 'youtube', thumb: thumb('fetchr-h5', 480, 854) },
  { id: 'h6', title: 'Quiet Circuit Loops', file: 'quiet-circuit.mp3', date: 'Nov 19, 2026', format: 'MP3', quality: '256 kbps', size: '8.9 MB', source: 'youtube', thumb: thumb('fetchr-h6') },
];

export const previewMedia = {
  id: 'p1',
  title: 'Hollow Light — Studio Session (Live Recording)',
  source: 'youtube',
  creator: 'Ember Lane',
  subscribers: '1.2M subscribers',
  duration: '12:48',
  views: '4.8M views',
  published: 'Published Oct 14, 2026',
  thumb: thumb('fetchr-preview', 1280, 720),
  videoQualities: [
    { id: '2160', label: '4K', res: '3840 × 2160', size: '1.8 GB', codec: 'H.264' },
    { id: '1080', label: '1080p', res: '1920 × 1080', size: '412 MB', codec: 'H.264' },
    { id: '720', label: '720p', res: '1280 × 720', size: '198 MB', codec: 'H.264' },
    { id: '480', label: '480p', res: '854 × 480', size: '96 MB', codec: 'H.264' },
  ],
  audio: [
    { id: 'mp3-320', label: 'MP3 · 320 kbps', size: '31 MB' },
    { id: 'mp3-128', label: 'MP3 · 128 kbps', size: '12 MB' },
  ],
};

export const settingsDefaults = {
  downloadPath: '~/Movies/FETCHR',
  defaultType: 'video',
  defaultVideoQuality: '1080',
  defaultAudioQuality: 'mp3-320',
  saveThumbnails: true,
  theme: 'dark',
  concurrent: 3,
  notifications: true,
};

export const appVersion = '0.1.0';
