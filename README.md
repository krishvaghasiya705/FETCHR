<p align="center">
  <img src="./src/icons/android-chrome-192x192.png" width="112" alt="FETCHR app icon" />
</p>

<p align="center">
  <img
    src="https://capsule-render.vercel.app/api?type=waving&amp;color=0:17182F,55:6655FF,100:C8FF59&amp;height=220&amp;section=header&amp;text=FETCHR&amp;fontSize=72&amp;fontColor=F7F7FF&amp;animation=fadeIn&amp;fontAlignY=38&amp;desc=LINK%20%E2%86%92%20PREVIEW%20%E2%86%92%20DOWNLOAD&amp;descAlignY=61&amp;descSize=16"
    width="100%"
    alt="Animated FETCHR banner"
  />
</p>

<p align="center">
  <strong>A local-first media downloader with a live queue, format controls, and a polished React interface.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&amp;logoColor=20232A" alt="React 18" />
  <img src="https://img.shields.io/badge/Vite-5-646CFF?logo=vite&amp;logoColor=white" alt="Vite 5" />
  <img src="https://img.shields.io/badge/Node.js-18%2B-339933?logo=nodedotjs&amp;logoColor=white" alt="Node.js 18 or newer" />
  <img src="https://img.shields.io/badge/Express-5-000000?logo=express&amp;logoColor=white" alt="Express 5" />
</p>

## What is FETCHR?

FETCHR turns a supported media link into a preview and a manageable download. Paste a YouTube, YouTube Shorts, or supported public Instagram/Reels URL, choose a video or audio format, then follow the job from the live queue through to your local download folder.

The app runs on your computer: a React and Vite frontend talks to a local Express API, which manages media information, download jobs, and saved settings.

## Highlights

- **Preview before downloading** — inspect media details and available formats.
- **Choose the output** — download video as MP4 or extract audio as MP3.
- **Keep jobs organized** — monitor progress, cancel or retry jobs, and browse completed downloads and history.
- **Pick up where you left off** — settings, history, and queue state are stored locally.
- **A little motion, thoughtfully used** — animated transitions, a staged loader, and reduced-motion support.

## Setup

### Requirements

- [Node.js 18 or newer](https://nodejs.org/) and npm.
- [`yt-dlp`](https://github.com/yt-dlp/yt-dlp#installation) installed and available on your `PATH` for media information and downloads.
- [FFmpeg](https://ffmpeg.org/download.html) available on your `PATH` for MP3 extraction and format merging.

Check that the downloader tools are available in a terminal:

```shell
yt-dlp --version
ffmpeg -version
```

### Windows: quick start

1. Install Node.js, `yt-dlp`, and FFmpeg.
2. Double-click [`run.bat`](./run.bat). It installs npm dependencies if needed, starts both services, and opens the app.
3. Visit [http://localhost:5173](http://localhost:5173) if it does not open automatically.

Keep the FETCHR server window open while using the app. Close that window to stop the development services.

### macOS, Linux, or terminal

Clone the repository and install dependencies:

```shell
git clone https://github.com/krishvaghasiya705/FETCHR.git
cd FETCHR
npm install
```

Start the development frontend and API together:

```shell
npm run dev
```

| Service | Address |
| --- | --- |
| Web app (Vite) | [http://localhost:5173](http://localhost:5173) |
| Local API (Express) | `http://127.0.0.1:8787` |

During development, Vite forwards `/api` requests to the local Express API.

### Run the production build locally

```shell
npm start
```

This builds the frontend and starts the local server at [http://127.0.0.1:8787](http://127.0.0.1:8787).

## How it works

1. **Paste a link.** The frontend sends the URL to the local API for validation and media details.
2. **Preview and configure.** FETCHR presents the available information and lets you select MP4 video quality or MP3 audio.
3. **Queue the job.** The Express server starts and tracks the download using `yt-dlp`; FFmpeg handles audio extraction or merging when needed.
4. **Watch progress.** The API streams job updates to the frontend, where you can monitor, cancel, or retry downloads.
5. **Find your files.** Downloads go to the configured destination (the project `downloads/` folder by default). History and settings are kept locally.

## Project map

| Path | Purpose |
| --- | --- |
| `src/App.jsx` | App shell, navigation, and screen routing |
| `src/screens/` | Dashboard, preview, download configuration, queue, history, and settings |
| `src/components/` | Shared interface components and motion effects |
| `src/services/api.js` | Frontend client for the local API |
| `server.js` | Express API, download queue, persistence, and production file serving |
| `src/styles/` | Design tokens, layout, and animation styles |
| `src/icons/` | Favicon, app icons, and web manifest |

## Data and privacy

FETCHR is designed to run locally. The API binds to `127.0.0.1`; downloads are saved on your computer. App settings, history, and queue state are stored in the `.fetchr` directory under your home folder. The default download destination is `downloads/` in the project, and can be changed in Settings.

## Troubleshooting

- **The app does not start:** confirm Node.js and npm are installed, then run `npm install` and `npm run dev` again.
- **The API is unavailable:** check that port `8787` is free and look for errors in the server window.
- **The web page does not load:** check that port `5173` is free and that Vite started successfully.
- **A download fails:** verify `yt-dlp --version` works in the same terminal used to start FETCHR. Install FFmpeg and add it to `PATH` for MP3 extraction or format merging.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Run the Vite frontend and Express API together |
| `npm run build` | Create the production frontend in `dist/` |
| `npm run preview` | Preview the production frontend with Vite |
| `npm start` | Build the frontend and serve it with the local API |

> **Use responsibly:** only download media you own or have permission to save, and follow the relevant platform terms and applicable laws.
