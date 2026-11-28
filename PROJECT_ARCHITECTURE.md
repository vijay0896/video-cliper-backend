# OpenShorts — Full-Stack Project & Code Architecture Guide

OpenShorts is a full-stack AI video creation and repurposing platform composed of a React/Vite frontend ([`OPENSHORTS-FRONTEND`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND)) and a Node.js/Express ESM backend ([`OPENSHORTS-BACKEND`](file:///Users/vijaychoudhary/OPENSHORTS-BACKEND)). It turns long-form videos, live streams, and short-form scripts into vertical **9:16 Reels/Shorts** and high-CTR **YouTube thumbnails** using **Google Gemini**, **FFmpeg**, **yt-dlp**, and **rsvg-convert**.

---

## 1. Project Overview & Core Capabilities

OpenShorts provides four main workspace surfaces in the web UI:

| Nav Index | Route | Module | What It Does |
| :--- | :--- | :--- | :--- |
| `01` | `/` | **Clip Generator** (`Dashboard`) | Accepts YouTube URLs, live streams, or uploaded video files (`.mp4`, `.mov`, `.mkv`, `.webm`, `.avi` up to 1 GB). Extracts audio, identifies viral moments via Gemini, crops/frames into `1080x1920` 9:16 vertical shorts with top hook titles, and generates social captions. |
| `02` | `/thumbnails` | **YouTube Studio** (`ThumbnailStudio`) | Extracts candidate video frames, scores/analyzes frames with Gemini, generates viral YouTube titles, synthesizes `1280x720` high-CTR thumbnail overlays, generates video descriptions, and tracks publishing jobs. |
| `03` | `/ai-reels` | **AI Reels Studio** (`AiReels`) | Converts a topic or script (`Hinglish`, `Hindi`, `English`) into multi-scene 9:16 reels (`30s`, `45s`, `60s`) with AI scene planning, voiceover narration, animated captions, and 4 generation engines (`sketch`, `storyboard`, `hybrid`, `video`). |
| `04` | `/settings` | **Settings** (`Settings`) | Configures Bring-Your-Own-Key (BYOK) Google Gemini API credentials in browser storage and shows local backend server connectivity details. |

### Key Architectural Highlights
- **Direct Media Rendering Pipeline:** Video rendering, SVG-to-PNG text/sketch rasterization, vertical 9:16 framing, and caption burn-in are executed directly with `ffmpeg`, `ffprobe`, `yt-dlp`, and `/opt/homebrew/bin/rsvg-convert` (Apple Silicon builds use `h264_videotoolbox` hardware encoding, falling back to `libx264`).
- **Gemini Multi-Model Fallback & Dual API Versions:** Uses `@google/genai` with both `v1` and `v1beta` clients (`AI_CONFIG.CANDIDATE_MODELS` ordered fallback ladder + transient `503`/`429` retries).
- **Resilient Free-Tier Sketch & TTS Support:** `AI Reels` defaults to `sketch` (whiteboard/blueprint/comic progressive 4-stage SVG animations rendered via `rsvg-convert` + FFmpeg `xfade`) so reels can render without paid image/video models, and falls back to macOS `say` (`Rishi`, `Lekha`, `Samantha`) if Gemini TTS hits Free Tier `429` daily rate limits.
- **Zero-Database Local Job Orchestration:** Job progress (`JobRepository`) and studio sessions (`ThumbnailService.sessions` / `publishJobs`) live in-memory via `Map` stores while assets persist under `uploads/` and `output/`.

---

## 2. System Architecture & End-to-End Workflows

### 2.1 High-Level Full-Stack Architecture

```mermaid
flowchart LR
    subgraph Frontend["OPENSHORTS-FRONTEND (Vite + React, Port 5173)"]
        UI["Pages: Dashboard · ThumbnailStudio · AiReels · Settings"]
        Store["Redux Toolkit Store (appSlice · authSlice · baseApi)"]
        Proxy["Vite Dev Proxy (/api · /videos · /output · /uploads · /thumbnails)"]
        UI --> Store --> Proxy
    end

    subgraph Backend["OPENSHORTS-BACKEND (Express ESM, Default 8000 / Dev 5060)"]
        MW["Middleware Stack (helmet · cors · compression · rate-limit · multer · zod)"]
        Routes["Router (/api and /api/v1)"]
        Jobs["Jobs · Media · Clips · Render"]
        Thumb["Thumbnail Studio"]
        Reels["AI Reels & Sketch Engine"]
        Mem["In-Memory Maps (Jobs · Sessions) + Disk (uploads/ · output/)"]
        MW --> Routes
        Routes --> Jobs --> Mem
        Routes --> Thumb --> Mem
        Routes --> Reels --> Mem
    end

    subgraph External["External APIs & System Binaries"]
        Gemini["Google Gemini API (v1 & v1beta via @google/genai)"]
        FFmpeg["ffmpeg & ffprobe (h264_videotoolbox / libx264)"]
        RSVG["/opt/homebrew/bin/rsvg-convert (SVG to PNG)"]
        YTDLP["yt-dlp (YouTube & Live Stream Ingestion)"]
        Say["macOS say TTS Fallback (Rishi · Lekha · Samantha)"]
    end

    Proxy --> MW
    Jobs --> Gemini
    Jobs --> YTDLP
    Jobs --> FFmpeg
    Jobs --> RSVG
    Thumb --> Gemini
    Thumb --> FFmpeg
    Reels --> Gemini
    Reels --> FFmpeg
    Reels --> RSVG
    Reels --> Say
```

### 2.2 Clip Generator Workflow (`01 · Clip Generator`)

1. **Submission (`useClipGenerator` -> `POST /api/process`):**
   - Accepts either a JSON body (`url`, optional `startTime`/`endTime`, `targetClips`, `clipMinSeconds`, `clipMaxSeconds`, `liveCaptureSeconds`, `max_minutes`, `geminiApiKey`) or `multipart/form-data` with a video file (`uploadVideo.single('file')`).
   - Returns HTTP `201`/`200` immediately with `{ job_id, status }` while `JobsService.executePipeline` runs asynchronously.
2. **Polling (`GET /api/status/:id`):**
   - `useClipGenerator` polls `/api/status/:id` every `2000 ms` via RTK Query (`pollingInterval: 2000`) while `status === 'processing'`, updating `appSlice` (`progress`, `logs`, `result`) persisted in `localStorage` (`os_active_session`).
3. **Backend Pipeline Stages (`PIPELINE_CONFIG.PROGRESS`: `0 -> 10 -> 20 -> 35 -> 45 -> 60 -> 70 -> 100`):**
   - **Ingestion:** Downloads YouTube media or live capture via `MediaService.downloadYouTube` (`buildYtDlpVideoArgs`: `height<=720`, `[protocol*=m3u8][vcodec^=avc]`, `--concurrent-fragments 5`) OR trims an uploaded file (`sliceLocalVideo`).
   - **Probe & Letterbox Detection:** Probes stream geometry (`MediaService.probeVideo`) and inspects baked black bars via FFmpeg `cropdetect=24:16:0` (`detectBakedBlackBars`).
   - **Audio Extraction & Viral Analysis:** Extracts 64 kbps mono MP3 (`MediaService.extractAudio`) -> encodes base64 audio payload -> prompts Gemini via `ClipsService.analyzeAndPickMoments` (`executeWithModelFallback`). Falls back to evenly split segments if Gemini returns an empty list.
   - **Concurrent Vertical Rendering (`CONCURRENCY: 3`):**
     - `wrapTextLines` + `generateHookSvgMarkup` builds white wrapped hook title SVG text with drop shadow.
     - `/opt/homebrew/bin/rsvg-convert` rasterizes SVG to PNG (`createHookOverlayFile`).
     - `buildVerticalFilterGraph` strips baked black bars, scales landscape video (`width > height`, `calculateVideoTop` = `480`) to 960px height centered inside a `1080x1920` solid black letterbox canvas, overlays the hook PNG, and encodes AAC 192k + H.264 MP4 (`+faststart`, `-threads 4`).

```mermaid
sequenceDiagram
    actor User
    participant FE as Frontend (useClipGenerator)
    participant API as Express (/api/process & /api/status/:id)
    participant Job as JobsService + MediaService
    participant AI as ClipsService (Gemini Fallback Ladder)
    participant Render as RenderService (rsvg-convert + ffmpeg)

    User->>FE: Submit YouTube URL or Video File
    FE->>API: POST /api/process (+ X-Gemini-Key header)
    API-->>FE: { job_id, status: "pending" }
    loop Every 2000ms while processing
        FE->>API: GET /api/status/:id
        API-->>FE: { status, progress, logs, result }
    end
    Job->>Job: yt-dlp download or local slice + ffprobe + cropdetect
    Job->>Job: Extract 64k mono MP3 audio
    Job->>AI: analyzeAndPickMoments(audioBase64)
    AI-->>Job: Timestamped viral moments (start, end, hook, why, metadata)
    par Concurrent Pool (3 workers)
        Job->>Render: renderVerticalClip (Hook SVG → PNG → 1080x1920 MP4)
    end
    FE->>API: Final poll receives status: "completed" + clips[]
```

### 2.3 AI Reels Script-to-Reel Workflow (`03 · AI Reels`)

```mermaid
flowchart TD
    A["User Topic or Multi-Shot Script"] -->|POST /api/ai-reels/script| B["Script Writer (Gemini)"]
    B --> C["Editable Script & Scene Duration (30s / 45s / 60s)"]
    C -->|POST /api/ai-reels/storyboard| D["Storyboard Planner (Scenes + Visual Prompts + sketchPlan)"]
    D -->|POST /api/ai-reels/generate| E["AiReelsService.executeReelPipeline"]

    E --> F["Batch Voiceover Synthesis (1 Gemini TTS Call)"]
    F -->|Success| G["Split Audio by silencedetect or Word Ratio"]
    F -->|429 Free Tier Exhausted| H["macOS say Fallback (Rishi · Lekha · Samantha -> AAC/WAV)"]

    G --> I{"Engine Mode Selection"}
    H --> I

    I -->|sketch| J["4-Stage Progressive SVG Reveals + rsvg-convert + FFmpeg xfade"]
    I -->|storyboard| K["Gemini Image Gen + FFmpeg zoompan Motion"]
    I -->|hybrid| L["Scene 1 AI Video + Storyboard Image Scenes"]
    I -->|video| M["All Scenes via Gemini v1beta Video Polling (delivery: uri)"]

    J --> N["Optional Hook Title PNG + Chunked Caption PNG Overlays"]
    K --> N
    L --> N
    M --> N

    N --> O["concatSceneClips (ffmpeg -c copy) → Final 1080x1920 MP4"]
```

### 2.4 YouTube Studio Workflow (`02 · YouTube Studio`)
1. `POST /api/thumbnail/upload` registers a source video and extracts candidate frames via FFmpeg (`GET /api/thumbnail/frames/:session_id`).
2. `POST /api/thumbnail/analyze` analyzes frames via Gemini.
3. `POST /api/thumbnail/titles` and `POST /api/thumbnail/describe` generate CTR titles and video descriptions.
4. `POST /api/thumbnail/generate` composites a `1280x720` thumbnail with overlay styling (`renderThumbnailWithOverlay`).
5. `POST /api/thumbnail/publish` and `GET /api/thumbnail/publish/status/:id` trigger and track publishing state via `ThumbnailService.publishJobs`.

---

## 3. Libraries & System Dependencies

### 3.1 Backend Dependencies (`OPENSHORTS-BACKEND/package.json`)
Package name: `openshorts-backend` (`v1.0.0`, ESM `"type": "module"`). Scripts: `start` (`node server.js`), `dev` (`nodemon server.js`).

| Package | Version | Purpose in Codebase |
| :--- | :--- | :--- |
| `express` | `^4.21.1` | Core HTTP framework, static asset mounts, JSON/URL-encoded parsing (`50mb`), dual `/api` & `/api/v1` routers. |
| `@google/genai` | `^3.6.0` | Official Google Gemini SDK used across `clips`, `thumbnail`, and `aiReels` (`v1` and `v1beta` clients). |
| `zod` | `^3.23.8` | Request payload validation and preprocessing via [`validate.js`](file:///Users/vijaychoudhary/OPENSHORTS-BACKEND/src/core/middlewares/validate.js) and module `*.validation.js` schemas. |
| `execa` | `^9.5.2` | Spawning subprocesses (`ffmpeg`, `ffprobe`, `yt-dlp`, `rsvg-convert`, `say`) cleanly. |
| `multer` | `^1.4.5-lts.1` | Multipart video uploads up to `1 GB` in [`upload.js`](file:///Users/vijaychoudhary/OPENSHORTS-BACKEND/src/core/middlewares/upload.js). |
| `express-rate-limit` | `^8.7.5` | Protects routes with `generalApiLimiter`, `heavyJobLimiter`, and `aiGenerationLimiter`. |
| `helmet` | `^8.0.0` | HTTP security headers with CSP disabled and cross-origin resource policy set to `cross-origin`. |
| `cors` | `^2.8.5` | Development-permissive CORS supporting credentials, `Range` requests, `X-Gemini-Key`, and Private Network Access. |
| `compression` | `^1.7.4` | Gzip/deflate HTTP response compression. |
| `morgan` | `^1.10.0` | Request logging middleware. |
| `dotenv` | `^16.4.5` | Loads `.env` variables in `env.js`. |
| `uuid` | `^10.0.0` | Generates unique job IDs, request IDs, and uploaded filenames. |
| `edge-tts-universal` | `^1.4.0` | Installed in `package.json`; **currently unused** inside `src/` (candidate package from TTS experimentation). |
| `remotion`, `@remotion/bundler`, `@remotion/renderer`, `react`, `react-dom` | `^4.0.0` / `^18.2.0` | Listed in `package.json`; **currently unused** inside `OPENSHORTS-BACKEND/src/` (rendering runs on FFmpeg + `rsvg-convert`). |
| `nodemon` *(dev)* | `^3.1.7` | Auto-restarts `server.js` during `npm run dev`. |

### 3.2 Frontend Dependencies (`OPENSHORTS-FRONTEND/package.json`)
Package name: `openshorts-app` (Vite + React SPA). Scripts: `dev` (`vite`), `build` (`vite build`), `lint`, `preview`.

| Package | Version | Purpose in Codebase |
| :--- | :--- | :--- |
| `react` / `react-dom` | `^18.2.0` | UI runtime mounted in [`main.jsx`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/main.jsx). |
| `@reduxjs/toolkit` | `^2.15.0` | State slices (`appSlice`, `authSlice`) and RTK Query (`baseApi`, `clipsApi`, `aiReelsApi`). |
| `react-redux` | `^9.3.1` | Connects Redux store (`store.js`) and typed hooks (`hooks.js`) to React components. |
| `react-router-dom` | `^7.18.6` | Client-side routing via `createBrowserRouter` in [`router/index.jsx`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/router/index.jsx). |
| `lucide-react` | `^0.344.0` | Minimalist icon system used across navigation, cards, forms, and media controls. |
| `react-toastify` | `^11.2.0` | Toast feedback banners (`ToastContainer` in `main.jsx`, errors/success updates in hooks & settings). |
| `zod` | `^4.3.6` | Frontend schema dependency available in client package manifest. |
| `mediabunny` | `^1.39.2` | Client media utility package declared in `package.json`. |
| `remotion`, `@remotion/media`, `@remotion/media-utils`, `@remotion/player`, `@remotion/web-renderer` | `^4.0.447` | Client-side Remotion player/media packages declared in `package.json`. |
| `tailwindcss` / `postcss` / `autoprefixer` *(dev)* | `^3.4.19` / `^8.5.6` / `^10.4.23` | Utility styling powered by OKLCH CSS variables in [`tokens.css`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/tokens.css). |
| `vite` / `@vitejs/plugin-react` / `eslint` *(dev)* | `^4.5.3` / `^4.2.1` / `^9.39.5` | Build tooling, local dev proxy (`5173 -> 5060`), and linting. |

### 3.3 Required macOS / System Binaries
`env.js` prepends `/opt/homebrew/bin` and `/usr/local/bin` to `process.env.PATH` so Node subprocesses resolve:
- `ffmpeg` & `ffprobe`: Video probing, `cropdetect`, vertical composition, `zoompan`, `xfade`, `silencedetect`, audio extraction, and thumbnail rendering.
- `/opt/homebrew/bin/rsvg-convert`: Rasterizes SVG hook titles, sketch storyboard illustrations, and caption overlays into PNGs (used instead of FFmpeg `drawtext`/`libass`, which Homebrew FFmpeg lacks in the local build).
- `yt-dlp`: YouTube VOD & live stream segment downloading (`--concurrent-fragments 5`).
- `say` *(macOS)*: Local neural/system speech fallback (`Rishi`, `Lekha`, `Samantha`) when Gemini TTS returns `429`.

---

## 4. Code & Directory Structure

### 4.1 Backend Structure (`OPENSHORTS-BACKEND/`)

```text
OPENSHORTS-BACKEND/
├── server.js                      # Bootstraps directories, starts HTTP server, handles SIGTERM/SIGINT & crashes
├── app.js                         # Express app factory: security, CORS, static mounts, API mounts, error handlers
├── package.json                   # Backend manifest & scripts (start, dev)
├── .env.example                   # Sample environment config
├── README.md                      # Original backend README
├── MNC_GRADE_STATUS.md            # Engineering checklist / status notes
├── PROJECT_ARCHITECTURE.md        # This documentation file
└── src/
    ├── config/
    │   ├── ai.js                  # AI_CONFIG: Gemini fallback model ladder & retry settings
    │   ├── cors.js                # Permissive dev CORS allowing X-Gemini-Key, Range, PNA headers
    │   ├── env.js                 # Loads dotenv, prepends Homebrew PATH, exports typed config
    │   ├── logger.js              # Structured application logger
    │   └── rate-limit.js          # generalApiLimiter (150), heavyJobLimiter (10), aiGenerationLimiter (30)
    ├── core/
    │   ├── middlewares/
    │   │   ├── error.js           # Central errorHandler converting thrown errors to ApiResponse.error
    │   │   ├── httpLogger.js      # HTTP request logger middleware
    │   │   ├── notFound.js        # 404 fallback middleware
    │   │   ├── requestId.js       # Attaches UUID requestId to req.id & response headers
    │   │   ├── upload.js          # Multer diskStorage for video uploads (max 1 GB)
    │   │   └── validate.js        # Universal Zod request body/query/params validator
    │   └── utils/
    │       ├── apiResponse.js     # Unified response envelope (success, created, error)
    │       ├── appError.js        # Custom operational Error class with statusCode & error code
    │       ├── asyncHandler.js    # Express async controller wrapper forwarding rejections
    │       └── jsonParser.js      # parseLlmJson(): strips code fences and extracts JSON objects/arrays
    ├── modules/
    │   ├── health/
    │   │   ├── health.controller.js   # Returns { status: 'ready', uptime, timestamp }
    │   │   └── health.routes.js       # GET / and GET /ready
    │   ├── jobs/
    │   │   ├── jobs.constants.js      # DEFAULT_JOB_OPTIONS & PIPELINE_CONFIG progress stages
    │   │   ├── jobs.controller.js     # createJob, getJob, getJobLegacy, listJobs, getClipFile, generateClipCopy
    │   │   ├── jobs.repository.js     # In-memory Map store for jobs & timestamped logs
    │   │   ├── jobs.routes.js         # /api/jobs router endpoints
    │   │   ├── jobs.service.js        # Orchestrates download/slice -> probe -> Gemini -> concurrent render
    │   │   ├── jobs.utils.js          # extractGeminiKey, parseJobOptions, normalizeCaptionTimestamps, calculateVideoTop
    │   │   └── jobs.validation.js     # Zod schemas (emptyToUndefined coercion + passthrough)
    │   ├── media/
    │   │   ├── media.constants.js     # Media presets & CLI parameters
    │   │   ├── media.service.js       # downloadYouTube, sliceLocalVideo, probeVideo, extractAudio
    │   │   └── media.utils.js         # parseTimeToSeconds, formatSecondsToTimestamp, buildYtDlpVideoArgs, parseFfprobeOutput
    │   ├── clips/
    │   │   ├── clips.prompts.js       # Prompt templates for viral clip moment discovery & social copy
    │   │   ├── clips.service.js       # analyzeAndPickMoments() + copy generation via Gemini
    │   │   └── clips.utils.js         # getGeminiClient, prepareAudioPayload, executeWithModelFallback, resolveCopyFallback
    │   ├── render/
    │   │   ├── render.html.js         # wrapTextLines() & generateHookSvgMarkup() for vertical hook text
    │   │   ├── render.service.js      # renderVerticalClip(): hook PNG + cropdetect + FFmpeg 1080x1920 pipeline
    │   │   └── render.utils.js        # getRsvgBinary, detectBakedBlackBars, buildVerticalFilterGraph, getVideoEncoderArgs
    │   ├── thumbnail/
    │   │   ├── thumbnail.controller.js
    │   │   ├── thumbnail.prompts.js
    │   │   ├── thumbnail.routes.js    # Upload, frame extraction, analyze, titles, generate, describe, publish
    │   │   ├── thumbnail.service.js   # sessions & publishJobs Maps + 1280x720 FFmpeg thumbnail compositor
    │   │   ├── thumbnail.utils.js
    │   │   └── thumbnail.validation.js
    │   └── aiReels/
    │       ├── aiReels.constants.js   # Models, modes (sketch/storyboard/hybrid/video), styles, 8 voice presets
    │       ├── aiReels.controller.js
    │       ├── aiReels.prompts.js     # buildScriptWriterPrompt & buildStoryboardPrompt (plain & multi-shot scripts)
    │       ├── aiReels.routes.js      # /presets, /script, /storyboard, /generate, /status/:id
    │       ├── aiReels.service.js     # AiReelsService: script, storyboard, async reel execution pipeline
    │       ├── aiReels.sketch.js      # SKETCH_PALETTES, 20 SVG icon paths, 4-stage reveal + FFmpeg xfade renderer
    │       ├── aiReels.utils.js       # Batch TTS + silencedetect split, macOS say fallback, image/video gen, concat
    │       └── aiReels.validation.js  # Zod validation for script, storyboard, scene & reel generation payloads
    └── routes/
        └── index.js                   # Mounts /health, /jobs, /thumbnail, /ai-reels + frontend compat endpoints
```

### 4.2 Frontend Structure (`OPENSHORTS-FRONTEND/`)

```text
OPENSHORTS-FRONTEND/
├── vite.config.js                 # Vite server (5173) & dev proxy rules to localhost:5060 and localhost:3100
├── package.json                   # Frontend manifest & dependencies
└── src/
    ├── main.jsx                   # Root entry: ErrorBoundary -> Redux Provider -> LayoutProvider -> RouterProvider
    ├── index.css                  # Tailwind layers + reusable dark UI primitives (card, eyebrow, btn-*, input-field)
    ├── tokens.css                 # OKLCH "Lumen / night foundry" design tokens & font stacks
    ├── config.js                  # Legacy API URL helper (getApiUrl)
    ├── config/
    │   └── env.config.js          # ENV & STORAGE_KEYS constants (AUTH_TOKEN, GEMINI_API_KEY, THEME, ADVANCED_OPTS)
    ├── context/
    │   └── LayoutContext.jsx      # Sidebar collapse / mobile layout state context
    ├── lib/
    │   └── api.js                 # Direct fetch helper (apiFetch / apiJson, QuotaError, ApiError)
    ├── utils/
    │   └── storage.js             # LocalStorage wrapper (StorageService)
    ├── store/
    │   ├── store.js               # Redux Toolkit configureStore (baseApi, app, auth)
    │   ├── hooks.js               # Typed useAppDispatch & useAppSelector hooks
    │   └── slices/
    │       ├── appSlice.js        # Persists active clip job state in localStorage ('os_active_session')
    │       └── authSlice.js       # Persists BYOK geminiApiKey ('gemini_api_key') & authToken ('openshorts_auth')
    ├── api/
    │   ├── apiTags.js             # RTK Query cache tag definitions
    │   ├── baseApi.js             # fetchBaseQuery injecting Bearer token & X-Gemini-Key; emits 'os:quota-wall' on 402
    │   └── aiReelsApi.js          # RTK Query endpoints for /api/ai-reels/*
    ├── router/
    │   └── index.jsx              # Routes: /, /thumbnails, /ai-reels, /settings (with /ai-agent and * redirects)
    ├── components/
    │   ├── MediaInput.jsx         # YouTube URL / file drop / time range / Target Reels selector form
    │   ├── ProcessingAnimation.jsx# Real-time job progress bar & log stream viewer
    │   ├── ResultCard.jsx         # Rendered short preview player, score/reason, copy generator & download
    │   ├── ThumbnailStudio.jsx    # Interactive studio workflow UI for frame selection & 1280x720 thumbnail gen
    │   ├── common/
    │   │   ├── ErrorBoundary.jsx  # React crash boundary
    │   │   └── TableSkeleton.jsx  # Loading placeholder component
    │   ├── layout/
    │   │   ├── AppLayout.jsx      # Fixed Sidebar + Header + scrollable <Outlet /> + MobileTabBar shell
    │   │   ├── Header.jsx         # Active section breadcrumb & Gemini ready status indicator
    │   │   ├── MobileTabBar.jsx   # Responsive mobile bottom navigation bar
    │   │   ├── Sidebar.jsx        # Collapsible desktop rail navigation
    │   │   └── sidebar.types.js   # NAV_ITEMS definition (01 Clip Generator .. 04 Settings)
    │   └── ui/
    │       ├── Modal.jsx          # Accessible dialog overlay
    │       ├── SegmentedControl.jsx
    │       └── StepIndicator.jsx
    └── pages/
        ├── Dashboard/
        │   ├── index.jsx          # Main Clip Generator page (idle -> processing -> completed results + Download All)
        │   ├── clipsApi.js        # RTK Query endpoints (/api/process, /api/status/:id, /api/config)
        │   └── hooks/
        │       └── useClipGenerator.js # Form submission, 2s status polling, Redux synchronization
        ├── ThumbnailStudio/
        │   └── index.jsx          # Wraps ThumbnailStudio component
        ├── AiReels/
        │   └── index.jsx          # Script writer, scene duration, visual/sketch style, voice presets & 9:16 preview
        └── Settings/
            ├── index.jsx          # Settings layout & local backend status card
            └── components/
                └── GeminiKeyCard.jsx # Masked BYOK Gemini API key input synced to authSlice
```

---

## 5. Backend Deep Dive & Code Breakdown

### 5.1 Server Bootstrapping & Express Middleware (`server.js` & `app.js`)
- [`server.js`](file:///Users/vijaychoudhary/OPENSHORTS-BACKEND/server.js) ensures `OUTPUT_DIR`, `UPLOAD_DIR`, and `OUTPUT_DIR/thumbnails` exist on startup, starts listening on `env.PORT || 8000` (local dev runs on `5060`), and handles `SIGTERM`/`SIGINT` graceful shutdown (with a 10-second force-exit fallback) plus `uncaughtException`/`unhandledRejection` safety handlers.
- [`app.js`](file:///Users/vijaychoudhary/OPENSHORTS-BACKEND/app.js) wires middlewares in strict order:
  1. `app.set('trust proxy', 1)`
  2. `requestIdMiddleware` & `httpLogger`
  3. `helmet` (`contentSecurityPolicy: false`, `crossOriginResourcePolicy: 'cross-origin'`, `crossOriginOpenerPolicy: false`)
  4. Private Network Access (`Access-Control-Allow-Private-Network: true`) & [`corsMiddleware`](file:///Users/vijaychoudhary/OPENSHORTS-BACKEND/src/config/cors.js)
  5. `compression()` & body parsers (`50mb` JSON/urlencoded)
  6. Static asset mounts: `/output`, `/videos` (`OUTPUT_DIR`), `/thumbnails` (`OUTPUT_DIR/thumbnails`), `/uploads` (`UPLOAD_DIR`)
  7. Dual API mounts (`/api` and `/api/v1`) and health checks (`/health`, `/`)
  8. Terminal `notFoundHandler` and [`errorHandler`](file:///Users/vijaychoudhary/OPENSHORTS-BACKEND/src/core/middlewares/error.js)

### 5.2 Rate Limiting & Validation
- [`rate-limit.js`](file:///Users/vijaychoudhary/OPENSHORTS-BACKEND/src/config/rate-limit.js):
  - `generalApiLimiter`: `150` requests / `15 min` (automatically skips polling/media paths: `/health`, `/status/`, `/clips/`, `/frames/`, `/videos/`).
  - `heavyJobLimiter`: `10` requests / `15 min` (protects video download & FFmpeg job creation).
  - `aiGenerationLimiter`: `30` requests / `15 min` (protects Gemini copy/thumbnail generation endpoints).
- [`validate.js`](file:///Users/vijaychoudhary/OPENSHORTS-BACKEND/src/core/middlewares/validate.js) runs Zod schemas across `body`, `query`, or `params`, returning structured HTTP `400` validation responses when fields fail.
- [`jobs.validation.js`](file:///Users/vijaychoudhary/OPENSHORTS-BACKEND/src/modules/jobs/jobs.validation.js) uses an `emptyToUndefined` preprocessor on optional string/numeric fields (`url`, `startTime`, `endTime`, `targetClips`, etc.) plus `.passthrough()` so browser form defaults or empty fields do not cause false Zod rejections.

### 5.3 Gemini AI Integration & Resilient JSON Parsing
- [`ai.js`](file:///Users/vijaychoudhary/OPENSHORTS-BACKEND/src/config/ai.js) defines an ordered unique model cascade (`env.GEMINI_MODEL`, `'gemini-4-hydrogen'`, `'gemini-4-argon'`, `'gemini-4-neon'`, `'gemini-3.1-flash-lite'`, `'gemini-2.5-flash'`) with `MAX_ATTEMPTS_PER_MODEL: 2` and `TRANSIENT_BACKOFF_MS: 2000`.
- [`clips.utils.js`](file:///Users/vijaychoudhary/OPENSHORTS-BACKEND/src/modules/clips/clips.utils.js) wraps calls in `executeWithModelFallback`, retrying transient `503`/`429` responses before stepping down to the next candidate model.
- [`jsonParser.js`](file:///Users/vijaychoudhary/OPENSHORTS-BACKEND/src/core/utils/jsonParser.js) (`parseLlmJson`) strips Markdown code fences and scans for whichever outer JSON delimiter (`{...}` vs `[...]`) appears first, tolerating minor conversational wrapper text around model outputs.

### 5.4 Video Rendering & Sketch Animation Engines
- **Clip Vertical Engine (`modules/render/`):**
  - `detectBakedBlackBars` inspects source video frames with FFmpeg `cropdetect=24:16:0` to remove baked-in letterbox borders automatically before vertical framing.
  - `calculateVideoTop` positions landscape sources (`width > height`) at `top = 480` inside the `1080x1920` black frame after scaling to `960px` height (`crop=1080:960`).
  - `generateHookSvgMarkup` wraps hook titles via `wrapTextLines` and rasterizes via `/opt/homebrew/bin/rsvg-convert` so crisp multi-line typography overlays without needing FFmpeg `libass`/`libfreetype`.
- **AI Reels Engine (`modules/aiReels/`):**
  - **Voiceover Batching & Fallback (`aiReels.utils.js`):** Joins all scenes with ` <long pause> ` in a single `gemini-3.8-flash-tts` call to save quota, then splits segments using FFmpeg `silencedetect` or proportional word counts. On `429` Free Tier limits (e.g., `gemini-3.8-flash-lite-tts` 10 req/day cap), automatically synthesizes speech using macOS `say` (`Lekha`, `Rishi`, or `Samantha`).
  - **Modes (`aiReels.constants.js`):**
    - `sketch` *(Default, Free Tier compatible)*: [`aiReels.sketch.js`](file:///Users/vijaychoudhary/OPENSHORTS-BACKEND/src/modules/aiReels/aiReels.sketch.js) generates 4 progressive hand-drawn SVG reveal stages per scene across 3 palettes (`whiteboard`, `blueprint`, `comic`) and 20 vector `SKETCH_ICON_PATHS`, rasterizes them with `rsvg-convert`, and stitches smooth FFmpeg `xfade` draw-on transitions (`wipedown`, `wiperight`, `fade`) + synced chunked captions.
    - `storyboard`: Generates 9:16 scene images (`gemini-nano-banana-2.1` / `gemini-3.1-flash-lite-image`) + FFmpeg `zoompan` camera motion *(requires Gemini Paid Tier quota)*.
    - `hybrid`: Uses AI video generation for Scene 1 hook + storyboard images for subsequent scenes *(requires Paid Tier)*.
    - `video`: Generates every scene via `gemini-omni-1.2-flash` / `gemini-omni-1.1-flash` using the `v1beta` API (`delivery: 'uri'` polling) *(requires Paid Tier)*.
  - **Voices (`VOICE_PRESETS`):** `Puck`, `Kore`, `Fenrir`, `Charon`, `Zephyr`, `Aoede`, `Sulafat`, `Gacrux`.

### 5.5 Complete Backend API Reference
All routes below are mounted under both `/api` and `/api/v1` (`src/routes/index.js`):

| Domain | Method & Path | Rate Limit / Middleware | Handler | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **Health** | `GET /health` & `GET /health/ready` | Skips limiter | `HealthController.getHealth` | Returns backend readiness, uptime, and ISO timestamp. |
| **Config** | `GET /config` | `generalApiLimiter` | Inline route | Frontend feature/config discovery. |
| **Jobs (Compat)** | `POST /process` | `heavyJobLimiter`, `uploadVideo.single('file')`, `validate(createJobSchema)` | `JobsController.createJob` | Main clip generation endpoint called by Frontend Dashboard. |
| **Jobs (Compat)** | `GET /status/:id` | Skips limiter | `JobsController.getJobLegacy` | Returns `{ status, progress, logs, log_times, result, error }`. |
| **Copy** | `POST /clip/generate-copy` & `POST /generate-copy` | `aiGenerationLimiter`, `validate(generateCopySchema)` | `JobsController.generateClipCopy` | Generates viral YouTube/TikTok/Instagram titles & descriptions. |
| **Jobs (REST)** | `POST /jobs`, `GET /jobs`, `GET /jobs/:id`, `GET /jobs/:id/clips/:filename`, `POST /jobs/generate-copy` | Standard / `jobs.routes.js` | `JobsController` | RESTful job inspection, list, copy generation, and direct clip file download. |
| **AI Reels** | `GET /ai-reels/presets` | `generalApiLimiter` | `AiReelsController` | Returns visual styles, engine modes, and 8 voice presets. |
| **AI Reels** | `POST /ai-reels/script` | `aiGenerationLimiter` | `AiReelsController` | Generates Hinglish/Hindi/English narration script from a topic. |
| **AI Reels** | `POST /ai-reels/storyboard` | `aiGenerationLimiter` | `AiReelsController` | Breaks plain or `Shot N:` scripts into visual & sketch-planned scenes. |
| **AI Reels** | `POST /ai-reels/generate` | `heavyJobLimiter` | `AiReelsController` | Queues asynchronous 9:16 AI Reel synthesis job. |
| **AI Reels** | `GET /ai-reels/status/:id` | Skips limiter | `AiReelsController` | Polls reel generation progress, logs, and output video path. |
| **Thumbnail** | `POST /thumbnail/upload` | `thumbnail.routes.js` | `ThumbnailController` | Uploads/registers video and prepares frame extraction session. |
| **Thumbnail** | `GET /thumbnail/frames/:session_id` | `thumbnail.routes.js` | `ThumbnailController` | Lists extracted candidate frames for a studio session. |
| **Thumbnail** | `POST /thumbnail/analyze`, `/titles`, `/generate`, `/describe`, `/publish` | `thumbnail.routes.js` | `ThumbnailController` | Gemini frame analysis, titles, 1280x720 render, descriptions & publish. |
| **Thumbnail** | `GET /thumbnail/publish/status/:id` | `thumbnail.routes.js` | `ThumbnailController` | Checks status of a YouTube publishing job. |

---

## 6. Frontend Deep Dive & Code Breakdown

### 6.1 Provider Tree & Client Routing
- [`main.jsx`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/main.jsx) wraps the app in `ErrorBoundary` -> Redux `Provider` -> `LayoutProvider` -> React Router `RouterProvider` + `ToastContainer`.
- [`router/index.jsx`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/router/index.jsx) configures `createBrowserRouter` inside `<AppLayout />`:
  - `/` -> `DashboardPage`
  - `/thumbnails` -> `ThumbnailStudioPage`
  - `/ai-reels` -> `AiReelsPage`
  - `/settings` -> `SettingsPage`
  - `/ai-agent` and `*` -> redirect to `/`

### 6.2 Redux Store, State Persistence & RTK Query API Layer
- [`store.js`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/store/store.js) combines `[baseApi.reducerPath]`, `app: appReducer`, and `auth: authReducer` with `baseApi.middleware`.
- [`appSlice.js`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/store/slices/appSlice.js) manages `activeJobId`, `status`, `progress`, `logs`, `sourceMedia`, and `result`, persisting the active clip job session to `localStorage` under `os_active_session` so refreshes keep in-progress work visible.
- [`authSlice.js`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/store/slices/authSlice.js) reads/writes `geminiApiKey` (`STORAGE_KEYS.GEMINI_API_KEY` = `'gemini_api_key'`) and `authToken` (`STORAGE_KEYS.AUTH_TOKEN` = `'openshorts_auth'`).
- [`baseApi.js`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/api/baseApi.js) automatically attaches `Authorization: Bearer <token>` and `X-Gemini-Key: <key>` headers on RTK Query requests, and dispatches a custom window event `'os:quota-wall'` whenever an endpoint returns HTTP `402`.
- [`clipsApi.js`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/pages/Dashboard/clipsApi.js) & [`aiReelsApi.js`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/api/aiReelsApi.js) define typed RTK Query mutations and polling queries. Legacy/Studio surfaces (`ThumbnailStudio.jsx`, `ResultCard.jsx`) use [`lib/api.js`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/lib/api.js) (`apiFetch`/`apiJson`).
  > **Implementation Note:** RTK Query (`baseApi.js` / `authSlice.js` / `GeminiKeyCard.jsx`) stores and reads the Gemini key under `localStorage` key `'gemini_api_key'`, while `ThumbnailStudio.jsx` / `ResultCard.jsx` also reference `'gemini_key'`.

### 6.3 Core UI Flows & Components
- **Shell (`components/layout/`):** `Sidebar.jsx` renders desktop navigation from `NAV_ITEMS` (`sidebar.types.js`) and collapses via `LayoutContext`; `Header.jsx` displays the current section index (`01 · clip generator`, `03 · ai reels`, etc.) and live Gemini readiness; `MobileTabBar.jsx` switches layout seamlessly on narrow viewports.
- **Dashboard (`pages/Dashboard/index.jsx` + `hooks/useClipGenerator.js`):**
  - **Idle State:** Renders [`MediaInput.jsx`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/components/MediaInput.jsx) (YouTube URL vs video dropzone, optional start/end timestamps, Target Reels chips `1, 3, 5, 7, 9, 10`). Note `MediaInput` omits null/empty optional timestamps before submission.
  - **Processing State:** [`ProcessingAnimation.jsx`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/components/ProcessingAnimation.jsx) shows progress percentage and streaming backend pipeline logs updated every `2s`.
  - **Results State:** Renders a grid of [`ResultCard.jsx`](file:///Users/vijaychoudhary/OPENSHORTS-FRONTEND/src/components/ResultCard.jsx) players with metadata, "Why it works" expandable rationale, per-clip copy generation modal, and individual download buttons. The "Download All" button first tries `/api/jobs/:id/download-all` and automatically falls back to triggering individual clip downloads.
- **AI Reels Page (`pages/AiReels/index.jsx`):** Provides language toggles (`hinglish`, `hindi`, `english`), topic-to-script writer, live word/duration counter (`30s`, `45s`, `60s`), engine selector cards (`Sketch Animated`, `Storyboard Motion`, `Hybrid Hook`, `Full AI Video`), visual style / narrator voice / delivery tone controls, interactive storyboard editor modal, and live 9:16 preview player + pipeline log drawer.
- **Design System (`tokens.css` & `index.css`):** Implements the dark **"Lumen / night foundry"** palette in OKLCH (`--color-paper`, `--color-paper-2`, `--color-paper-3`, `--color-accent` warm amber), using `"Instrument Serif"` lowercase display headings, `"Geist"` body copy, and `"JetBrains Mono"` telemetry/readout badges.

### 6.4 Vite Dev Proxy (`OPENSHORTS-FRONTEND/vite.config.js`)
The Vite development server runs on port `5173` and forwards backend requests automatically so the frontend uses relative URLs during development:
- Proxies `/api`, `/output`, `/uploads`, `/videos`, `/thumbnails` (bypassing HTML page accept headers), `/gallery`, and `/video` -> `VITE_PROXY_TARGET || 'http://localhost:5060'`
- Proxies `/render` -> `http://localhost:3100`

---

## 7. Local Setup & Environment Variables

### 7.1 Environment Configuration (`OPENSHORTS-BACKEND/.env.example`)
Copy `.env.example` to `.env` in `OPENSHORTS-BACKEND`:

```env
PORT=8000                  # Set to 5060 in local .env to match Vite proxy target
NODE_ENV=development

GEMINI_API_KEY=            # Optional server fallback if user does not supply key via Settings UI
GEMINI_MODEL=gemini-3.1-flash-lite

UPLOAD_DIR=./uploads
OUTPUT_DIR=./output
TEMP_DIR=./temp

CORS_ORIGIN=http://localhost:5173,http://localhost:5175
```

### 7.2 Running Locally

```bash
# Terminal 1: Start Backend API (ensure PORT=5060 in .env if using default Vite proxy)
cd /Users/vijaychoudhary/OPENSHORTS-BACKEND
npm install
npm run dev

# Terminal 2: Start Frontend Dev Server (http://localhost:5173)
cd /Users/vijaychoudhary/OPENSHORTS-FRONTEND
npm install
npm run dev
```

To verify backend health and build the frontend bundle:

```bash
curl http://localhost:5060/api/health
cd /Users/vijaychoudhary/OPENSHORTS-FRONTEND && npm run build
```

---

## 8. Architectural Constraints & Current State Notes
1. **Ephemeral Job State:** `JobRepository` (`jobs.repository.js`) and `ThumbnailService.sessions`/`publishJobs` store state in memory. Restarting the Node server clears previous job statuses, although generated MP4s and thumbnails remain in `output/`.
2. **Gemini API Tier Differences:** Free Tier keys can run text/storyboard structuring (`gemini-3.1-flash-lite`) and limited TTS (`gemini-3.8-flash-lite-tts` / `gemini-3.8-flash-tts`), whereas image (`gemini-nano-banana-2.1`, `gemini-3.1-flash-lite-image`) and video (`gemini-omni-1.2-flash`) models return Free Tier `429` (`limit: 0`) errors. Use **Sketch Animated** mode in AI Reels for 100% Free Tier compatibility (with automatic macOS `say` voiceover fallback on TTS quota exhaustion).
3. **Unused Legacy/Experimental Packages:** `remotion` packages (`OPENSHORTS-BACKEND` and `OPENSHORTS-FRONTEND`) and `edge-tts-universal` (`OPENSHORTS-BACKEND`) exist in `package.json`, while active rendering and speech synthesis run on FFmpeg, `rsvg-convert`, Gemini TTS, and macOS `say`.
