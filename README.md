# AI Avatar Video Pipeline

![Node.js](https://img.shields.io/badge/Node.js-18%2B-43853D?style=for-the-badge&logo=node.js&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-API-111111?style=for-the-badge&logo=express&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![n8n](https://img.shields.io/badge/n8n-Webhook%20Automation-FF6C37?style=for-the-badge&logo=n8n&logoColor=white)
![PM2](https://img.shields.io/badge/PM2-Process%20Manager-2B037A?style=for-the-badge&logo=pm2&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue.svg?style=for-the-badge)

A portfolio-grade full-stack application for generating short AI avatar videos from a source URL. The interface is built in vanilla JavaScript and CSS, the application server is a lightweight Node.js and Express layer, and long-running generation work is delegated to an n8n webhook workflow.

The system turns a user-provided link into a generated script, synthesized audio, and a presenter-style video while keeping the browser responsive through explicit client-side polling rather than websockets or server-sent events.

## Overview

This project is designed to demonstrate end-to-end product engineering across frontend UX, API orchestration, and asynchronous workflow handling.

- The frontend accepts a YouTube, Instagram, or article URL and walks the user through a four-step pipeline.
- The Express server acts as the secure orchestration layer between the browser and n8n.
- n8n is responsible for the automation workflow that drafts the script, produces audio, and triggers video rendering.
- The browser polls the backend every 10 seconds until the video job completes and a playable video URL is returned.

## Architecture

### High-Level Flow

```text
Browser UI (Vanilla JS)
  -> POST /api/generate-script
  -> POST /api/generate-audio
  -> POST /api/generate-video
     -> Express backend
        -> n8n webhook endpoints
           -> content extraction / LLM / TTS / video provider
        <- returns jobId
  -> GET /api/video-status/:id every 10s
     -> Express backend
        -> n8n status webhook
        <- status or videoUrl
Browser updates UI when videoUrl is available
```

### Frontend and Backend Interaction

The frontend in `public/script.js` implements a staged workflow:

1. It submits the source URL to `/api/generate-script`.
2. It takes the returned script and submits it to `/api/generate-audio`.
3. It sends the synthesized audio, provider selection, optional API key, and avatar selection to `/api/generate-video`.
4. Once the backend returns a job ID, it starts an interval timer that calls `/api/video-status/:id` every 10 seconds.
5. When the backend responds with a `videoUrl`, the page reveals the final video player and marks the pipeline as completed.

This polling model is deliberate. It keeps the browser implementation simple, avoids maintaining persistent socket connections, and is a practical fit for external video providers whose render times are variable and often measured in tens of seconds or minutes.

### Express Server Responsibilities

The Node.js server in `server.js` provides a thin, focused API surface:

- Serves the static frontend from `public/`
- Accepts large JSON payloads to support Base64 audio transport
- Reads operational configuration from environment variables
- Forwards script, audio, and video generation requests to n8n webhooks
- Hosts generated audio files under `public/demos/` when a provider requires a public audio URL
- Proxies render status checks back to the browser

### n8n Workflow Role

The backend assumes an n8n workflow exists behind the configured webhook base URL. Conceptually, that workflow is split into four stages:

1. Source extraction from a user-provided URL
2. Script generation using an LLM
3. Text-to-speech synthesis
4. Video generation trigger and status lookup against a provider such as HeyGen or D-ID

This separation is important from an engineering perspective. It keeps the Express app fast and stateless while pushing long-running, third-party automation into a system that is designed to manage retries, branching, and webhook-style orchestration.

## Portfolio Mode

This repository includes a Mock API Portfolio Mode to demonstrate product behavior without requiring paid third-party rendering credits for every walkthrough.

- The UI includes a Demo Vault with preloaded source URLs, scripts, audio, and video assets.
- Demo flows simulate the full state progression in the sidebar so reviewers can evaluate the UX and state management model immediately.
- Cached demo assets in `public/demos/` allow the project to communicate the intended product behavior without forcing live renders during a portfolio review.

This is useful for hiring and portfolio contexts because it shows the orchestration and interaction design clearly while keeping the review experience stable and inexpensive.

## Features

- Four-stage visual pipeline with explicit status progression
- Provider-aware avatar selection for HeyGen and D-ID
- Script editing plus audio regeneration without restarting the full flow
- Backend-mediated video generation request flow
- Polling-based async job tracking with progressive UI updates
- Demo content vault for deterministic portfolio walkthroughs
- PM2-friendly deployment model for persistent process management

## Tech Stack

| Layer | Technology | Role |
| --- | --- | --- |
| Frontend | HTML, CSS, Vanilla JavaScript | Form input, UX states, polling loop, media playback |
| Backend | Node.js, Express | Static hosting, API proxying, request coordination |
| HTTP Client | Axios | Server-side calls to n8n webhooks |
| Automation | n8n | Workflow orchestration and provider integration |
| Process Runtime | PM2 | Production process management |
| Video Providers | HeyGen, D-ID | Avatar video rendering |

## Project Structure

```text
.
├── public/
│   ├── index.html
│   ├── script.js
│   ├── style.css
│   └── demos/
├── views/
├── server.js
├── n8n_worflow.json
├── package.json
└── README.md
```

## Getting Started

### Prerequisites

- Node.js 18 or later
- npm
- An n8n instance reachable from the Express server
- Optional provider credentials for HeyGen and D-ID if you want to perform live renders

### 1. Clone and Install

```bash
git clone https://github.com/yourusername/your-repo.git
cd your-repo
npm install
```

### 2. Configure Environment Variables

Create a local environment file from the example:

```bash
cp .env.example .env
```

Populate the values as needed:

```env
PORT=3001
PUBLIC_BASE_URL=https://video.spdwivedi.me
N8N_BASE=https://n8n.spdwivedi.me/webhook
HEYGEN_API_KEY=your_heygen_api_key_here
DID_API_KEY=your_did_api_key_here
```

Notes:

- `N8N_BASE` should point to the base webhook path used by your n8n automation.
- `PUBLIC_BASE_URL` must be publicly reachable if generated audio files need to be fetched by a third-party video provider.
- If provider keys are not supplied, live video rendering will fail by design.

### 3. Run Locally with Node

```bash
node server.js
```

The app will be available at `http://localhost:3001` unless overridden by `PORT`.

### 4. Run with PM2

For a portfolio deployment or lightweight production setup:

```bash
pm2 start server.js --name video-frontend
pm2 status
```

To restart after changes:

```bash
pm2 restart video-frontend
```

## Runtime Behavior

### Generation Flow

1. Enter a URL in the frontend.
2. The app requests a generated script from the backend.
3. The generated script is converted into audio.
4. The user can optionally edit the script and regenerate audio.
5. The user selects a video provider and avatar.
6. The backend starts the video job via n8n and returns a job ID.
7. The frontend polls the backend every 10 seconds until the job completes.
8. The completed video is displayed directly in the page.

### Demo Flow

The Demo Vault shortcuts the live integration path by preloading sample URLs and media assets, then animating the same state transitions used during a real request. This makes the project reviewable even when external APIs are unavailable, rate-limited, or too expensive to call repeatedly.

## Why This Project Matters

From a senior engineering perspective, this repository demonstrates more than a themed demo. It shows:

- Clean separation between UX, orchestration, and automation concerns
- Practical handling of asynchronous third-party work using polling and job IDs
- Sensible use of n8n as an automation boundary instead of overloading the application server
- A portfolio-aware strategy for showcasing stateful product behavior with mock assets when live APIs are costly

## License

This project is licensed under the MIT License. See the `LICENSE` file for details.