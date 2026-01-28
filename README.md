# Pastebin Lite

A lightweight pastebin application built with Next.js and Vercel KV for creating and sharing text snippets with optional expiry times and view limits.

## Features

- Create text pastes with shareable URLs
- Optional time-to-live (TTL) in seconds
- Optional view count limits
- Automatic paste expiration based on constraints
- Clean, minimal UI
- RESTful API

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Persistence**: Vercel KV (Redis)
- **Deployment**: Vercel (recommended)

## Persistence Layer

This application uses **Vercel KV**, a Redis-compatible key-value store, for data persistence. Vercel KV is serverless-friendly and ideal for this use case because:

- Automatic scaling with serverless functions
- Built-in TTL support for time-based expiry
- Fast read/write operations
- No manual database setup required on Vercel

The paste data structure stores:
- Paste content
- Creation timestamp
- View count
- Optional TTL and max views constraints

## Design Decisions

### 1. **Atomic View Counting**
Each API fetch increments the view count and checks constraints in a single operation to prevent race conditions.

### 2. **Deterministic Time Handling**
The application supports `TEST_MODE=1` environment variable to enable deterministic expiry testing using the `x-test-now-ms` header.

### 3. **Immediate Deletion**
When a paste reaches its view limit or expires, it's immediately deleted from storage rather than marked as deleted. This keeps the database clean and prevents stale data.

### 4. **Separate API and HTML Views**
- `/api/pastes/:id` - JSON API that counts views
- `/p/:id` - HTML view that doesn't count views (users can refresh without consuming views)

### 5. **URL Generation**
Paste URLs are generated using the deployment URL (auto-detected on Vercel via `VERCEL_URL` environment variable).

## API Routes

### Health Check
```
GET /api/healthz
```
Returns `{ "ok": true }` if the application can access the KV store.

### Create Paste
```
POST /api/pastes
Content-Type: application/json

{
  "content": "string (required)",
  "ttl_seconds": 60 (optional, integer >= 1),
  "max_views": 5 (optional, integer >= 1)
}
```

Response:
```json
{
  "id": "abc123",
  "url": "https://your-app.vercel.app/p/abc123"
}
```

### Fetch Paste (API)
```
GET /api/pastes/:id
```

Response:
```json
{
  "content": "paste content",
  "remaining_views": 4,
  "expires_at": "2026-01-01T00:00:00.000Z"
}
```

### View Paste (HTML)
```
GET /p/:id
```
Returns HTML page with the paste content.

## Running Locally

### Prerequisites
- Node.js 18+ 
- npm or yarn
- Vercel account (for KV database)

### Setup

1. **Clone the repository**
```bash
git clone <your-repo-url>
cd pastebin-lite
```

2. **Install dependencies**
```bash
npm install
```

3. **Set up Vercel KV**

Create a KV database in your Vercel dashboard:
- Go to https://vercel.com/dashboard
- Navigate to Storage tab
- Create a new KV database
- Copy the environment variables

4. **Configure environment variables**

Create a `.env.local` file:
```bash
cp .env.example .env.local
```

Add your Vercel KV credentials to `.env.local`:
```
KV_REST_API_URL=your_kv_url
KV_REST_API_TOKEN=your_kv_token
NEXT_PUBLIC_BASE_URL=http://localhost:3000
```

**Note**: `NEXT_PUBLIC_BASE_URL` is required for local development to generate correct paste URLs. On Vercel, this is auto-detected via the `VERCEL_URL` environment variable.

5. **Run the development server**
```bash
npm run dev
```

The application will be available at `http://localhost:3000`

## Deploying to Vercel

### Option 1: Deploy with Vercel CLI

1. **Install Vercel CLI**
```bash
npm install -g vercel
```

2. **Link your project**
```bash
vercel link
```

3. **Create a KV database**
```bash
vercel kv create
```

4. **Link KV to your project**
Follow the prompts to link the KV database to your project.

5. **Deploy**
```bash
vercel --prod
```

### Option 2: Deploy via GitHub

1. **Push code to GitHub**
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin <your-repo-url>
git push -u origin main
```

2. **Import to Vercel**
- Go to https://vercel.com/new
- Import your GitHub repository
- Create a KV database in the Storage tab
- Link the KV database to your project
- Deploy

### Environment Variables on Vercel

Vercel automatically sets `KV_REST_API_URL` and `KV_REST_API_TOKEN` when you link a KV database to your project. For testing, you may need to set:

```
TEST_MODE=1
```

## Testing

The application is designed to pass automated tests that check:

- Health endpoint availability
- Paste creation and retrieval
- View count limits
- TTL expiration (using `x-test-now-ms` header when `TEST_MODE=1`)
- Combined constraints
- Error handling

### Test Mode

Enable test mode by setting `TEST_MODE=1` in your environment variables. This allows the application to accept the `x-test-now-ms` header for deterministic time-based testing.

## Project Structure

```
pastebin-lite/
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── healthz/
│   │   │   │   └── route.ts          # Health check endpoint
│   │   │   └── pastes/
│   │   │       ├── route.ts           # POST /api/pastes
│   │   │       └── [id]/
│   │   │           └── route.ts       # GET /api/pastes/:id
│   │   ├── p/
│   │   │   └── [id]/
│   │   │       ├── page.tsx           # HTML paste view
│   │   │       └── not-found.tsx      # 404 page
│   │   ├── layout.tsx                 # Root layout
│   │   └── page.tsx                   # Home page (create paste UI)
│   └── lib/
│       └── db.ts                      # Database abstraction layer
├── .env.example                       # Environment variables template
├── .gitignore
├── next.config.js
├── package.json
├── tsconfig.json
└── README.md
```

## Limitations & Considerations

- **Serverless Execution**: The app is designed for serverless environments (Vercel). In-memory storage is not used.
- **Rate Limiting**: No built-in rate limiting is implemented. Consider adding this for production.
- **Maximum Paste Size**: Limited by Next.js request body size (default ~4MB).
- **ID Collision**: Uses 8-character random IDs. Collision probability is extremely low but not zero.

## License

MIT
