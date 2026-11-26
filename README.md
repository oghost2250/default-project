# ROOT Club site

Public site for ROOT Club — Zewail City. The original black / `#E10600` / white terminal
theme and animations are preserved; this project adds only the form and script hooks needed
for an Express API for events, join requests, and public config, backed by SQLite locally and
Turso in production.

## Quickstart

Requires Node 20+.

```bash
npm install
cp .env.example .env
npm start
```

Open http://localhost:3000. The server serves both the static site and the API.

Without `TURSO_DATABASE_URL`, local development uses `data/root-club.db` (created on first
start). Production on Vercel uses Turso: Vercel's serverless filesystem is not persistent, so
a local SQLite file would not survive between requests.

## API

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/events` | public | Published upcoming events, ordered by `event_date` ascending |
| POST | `/api/events` | `x-admin-token` | Create event |
| PUT | `/api/events/:id` | `x-admin-token` | Update event |
| DELETE | `/api/events/:id` | `x-admin-token` | Delete event |
| POST | `/api/join` | public | Store a join request; duplicate emails return `409` |
| GET | `/api/config` | public | Public Discord invite URL and contact email |

Event payload fields: `title`, `description`, `event_date` (`YYYY-MM-DD`), `event_time`,
`location`, `type` (`workshop`, `ctf`, `drill`, `talk`, `other`), and `is_published`
(boolean or `0`/`1`). Admins authenticate with the `x-admin-token` header.

Example create request (replace `YOUR_ADMIN_TOKEN` with the value from `.env`):

```bash
curl -X POST http://localhost:3000/api/events \
  -H "Content-Type: application/json" \
  -H "x-admin-token: YOUR_ADMIN_TOKEN" \
  -d '{"title":"Intro to CTF","description":"Hands-on beginner session","event_date":"2026-12-10","event_time":"18:00","location":"Lab 3","type":"ctf","is_published":true}'
```

Example update and delete requests:

```bash
curl -X PUT http://localhost:3000/api/events/1 \
  -H "Content-Type: application/json" \
  -H "x-admin-token: YOUR_ADMIN_TOKEN" \
  -d '{"title":"Intro to CTF","description":"Hands-on beginner session","event_date":"2026-12-10","event_time":"18:00","location":"Lab 3","type":"ctf","is_published":true}'

curl -X DELETE http://localhost:3000/api/events/1 \
  -H "x-admin-token: YOUR_ADMIN_TOKEN"
```

Example join request:

```bash
curl -X POST http://localhost:3000/api/join \
  -H "Content-Type: application/json" \
  -d '{"name":"Ada","email":"ada@zewailcity.edu.eg","discord":"ada"}'
```

The API stores the join request and returns `201` with `{"ok":true,"message":"request received — check your email"}`.
No email is sent by this project.

## Configuration

Copy `.env.example` to `.env` for local development. Production values are set in the Vercel
project (Project Settings → Environment Variables). Changing them requires a redeploy.

| Variable | Default | Description |
| --- | --- | --- |
| `ADMIN_TOKEN` | — | Required for `POST`/`PUT`/`DELETE /api/events`; sent in `x-admin-token` |
| `DISCORD_INVITE_URL` | `#` | Public Discord invite URL used by the Join the Discord button in the join section |
| `CLUB_CONTACT_EMAIL` | `root.club@example.com` | Public contact email used in the join section and footer |
| `TURSO_DATABASE_URL` | — | Turso `libsql://` database URL; when absent, local `data/root-club.db` is used |
| `TURSO_AUTH_TOKEN` | — | Turso auth token; set alongside `TURSO_DATABASE_URL` |
| `PORT` | `3000` | Local HTTP port; not needed on Vercel |

`ADMIN_TOKEN`, `TURSO_AUTH_TOKEN`, and your Turso URL are secrets. Do not commit `.env`.

## Deployment (Vercel + Turso)

1. Create a Turso database and obtain its URL and auth token:

   ```bash
   turso db create root-club
   turso db show root-club --url
   turso db tokens create root-club
   ```

   Tables are created automatically on startup/cold start; no separate migration step is needed.

2. In Vercel, set the project root directory to `root-club-site` if the repository root is the
   parent folder. Add the five environment variables above to Production (and Preview if you
   want preview deployments to use Turso). Do not set a local `file:` database URL on Vercel:
   the API function fails fast if `TURSO_DATABASE_URL` is missing on Vercel.

3. Deploy with Git integration or the CLI:

   ```bash
   npx vercel --prod
   ```

   `vercel.json` builds `api/index.js` with `@vercel/node` and rewrites `/api/*` to it. Static
   files are served from the project root, so the relative paths in `index.html` keep working.

## Development

```bash
npm test
npm start
```

`npm test` runs integration tests against in-memory SQLite. `npm start` runs the local server
with Express static serving. See `docs/design.md` and
`docs/superpowers/plans/2026-11-26-root-club-backend.md` for the design and implementation plan.

## Graceful fallback

The site remains usable when the API is unreachable:

- Existing placeholder event cards, the Discord `href="#"`, and placeholder contact text are
  left in place when requests fail.
- A successful empty event list renders exactly `No upcoming events — check back soon.`
- The join form shows `[OK] request received — check your email` on success and
  `[ERR] unable to reach the server — try again` on a network error, without reloading.
- Public config only replaces placeholder values with a real HTTP(S) Discord URL and a valid
  email address.
