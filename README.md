# FETCHR

Local-first media downloader with a React/Vite frontend and an Express API.

## Run

On Windows, double-click `run.bat` to start the app and open http://localhost:5173.

Or run from a terminal:

    npm install
    npm run dev

This starts both services together:

- Frontend: http://localhost:5173
- Local API: http://127.0.0.1:8787

The Vite development server proxies `/api` requests to the local API. YouTube and supported public Instagram downloads require `yt-dlp`; MP3 extraction and format merging require FFmpeg available on `PATH`.

For a production build and local server, run `npm start`.

## Structure

- `src/App.jsx` — shell, routing between screens, page transitions
- `src/screens/` — Dashboard, MediaPreview, DownloadConfig, DownloadManager, History, Settings
- `src/components/` — shared UI: sidebar, header, URL input, floating cards, progress, modal, toast
- `src/services/api.js` — frontend API client
- `server.js` — local API, downloader process management, and persistent settings/history/queue
- Routes are URL-driven: `/` (home), `/fetch?url=...`, `/preview?url=...`, `/configure?url=...`, `/downloads/{all,active,completed,failed}`, `/history`, and `/settings`. The legacy `/home` path redirects to `/`.
- `src/styles/tokens.css` — design tokens (colors, radii, easing)
- `src/styles/app.css` — component and layout styles, responsive breakpoints
- `src/styles/global.css` — base styles and reduced-motion handling

## Notes

- Animations use GSAP for transitions and CSS for ambient motion. `prefers-reduced-motion` is respected.
- Fonts load from Google Fonts (Space Grotesk, Manrope).
- New media files are saved in the project `downloads/` folder by default. Existing custom destinations are preserved.
- Settings, download history, and queue state are stored locally under `~/.fetchr`. Downloads interrupted by a backend restart are restored as failed jobs.
- Failed or cancelled jobs keep their source and format settings locally so they can be retried. Removing an item from History or the queue deletes its associated downloaded file(s), including saved thumbnails and partial files, as well as its linked record in the other view.
- The frontend and production API serve the app shell for direct navigation and refresh on supported routes.

## Intro, loader and cursor

- `src/components/LoadingScreen.jsx`: staged loader with brand letter reveal, a live progress counter tied to image preloading, floating image tiles that reveal and then exit in a flowing wave, and a marquee. Dismisses by lifting upward.
- `src/components/LiquidCursor.jsx`: glassy lens cursor (backdrop blur) with a gooey liquid trail, using `mix-blend-mode: difference`. Expands over interactive elements. Disabled on touch and reduced-motion.
- `src/App.jsx`: screens mount after the loader; sidebar and main content run a GSAP intro on boot.
- `src/styles/effects.css`: cursor and loader styles.
