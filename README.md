# RageBait-AI

## Project info

A high-intensity cyber-ops reaction challenge. Built with Vite, React, Tailwind CSS, and Gemini AI.

## Technical Setup

### Getting Started

1. Clone the repository
2. Install dependencies: `npm i`
3. Run the development server: `npm run dev`

### Deployment

This project is optimized for deployment on **Vercel** to utilize the serverless functions in the `api/` directory.

---

## Leaderboard + AI Trash Talk Setup

Both features run server-side via Vercel serverless functions. The client never writes to Firestore or calls Gemini directly.

### Environment Variables

Copy `.env.example` to `.env.local` and fill in the values:

```sh
cp .env.example .env.local
```

| Variable | Description |
|---|---|
| `FIREBASE_PROJECT_ID` | Firebase project ID |
| `FIREBASE_CLIENT_EMAIL` | Firebase service account email |
| `FIREBASE_PRIVATE_KEY` | Firebase service account private key (with `\n` line breaks) |
| `GEMINI_API_KEY` | Google Gemini API key |

### Firebase Setup

1. Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com)
2. Enable **Firestore** in the project
3. Create a service account key (Project Settings → Service Accounts → Generate New Private Key)
4. Copy the `project_id`, `client_email`, and `private_key` into your env vars
5. Deploy the Firestore security rules from `firestore.rules` (denies all client access)

### Local Development

```sh
npm install
npm run dev          # Vite dev server on :8080
npx vercel dev       # API routes on :3000 (proxies to Vite)
```

Or configure Vite to proxy `/api/*` to the Vercel dev server.

### Vercel Deployment

1. Push to your Git repo
2. Import the project in [vercel.com](https://vercel.com)
3. Add all env vars in **Settings → Environment Variables**
4. Deploy — the `api/` directory is automatically detected as serverless functions

### How It Works

- **Leaderboard**: `POST /api/leaderboard` validates and writes scores via Firebase Admin SDK. `GET /api/leaderboard?limit=20` returns top entries.
- **AI Trash Talk**: `POST /api/trash-talk` sends game state to Gemini and returns a contextual roast. Falls back to canned lines on timeout/failure.
- Both endpoints include rate limiting (5 req/60s per IP) and input validation.

