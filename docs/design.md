# ROOT Club backend — design

## Goal

Wire the existing static ROOT Club site to a small backend without changing the
black / `#E10600` / white terminal theme or any existing animation.

## Stack

- Node.js + Express.
- `@libsql/client` for SQLite: a local `file:` database in development and
  Turso (`libsql://`) in production.
- Vercel serverless function at `api/index.js`; Vercel serves the static files
  from the project root and rewrites `/api/*` to the function.
- Vanilla JS only on the frontend. No frontend build step.

## API

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| GET | `/api/events` | public | Upcoming published events, sorted by `event_date` ascending |
| POST | `/api/events` | `x-admin-token` | Create event |
| PUT | `/api/events/:id` | `x-admin-token` | Update event |
| DELETE | `/api/events/:id` | `x-admin-token` | Delete event |
| POST | `/api/join` | public | Store a join request, with duplicate-email guard |
| GET | `/api/config` | public | Public Discord invite URL and contact email |

Admin token comparison uses a constant-time string comparison. Invalid admin
tokens return `403`; malformed payloads return `400`; duplicate join emails
return `409`.

## Schema

```sql
events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  event_date TEXT NOT NULL,       -- YYYY-MM-DD
  event_time TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL CHECK (type IN ('workshop','ctf','drill','talk','other')),
  is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0,1)),
  created_at TEXT NOT NULL
)

join_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  discord TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
)
```

Schema creation is idempotent and runs on startup/cold start.

## Frontend changes

- New `js/backend.js`, loaded after `main.js`:
  - fetches `/api/events`; on success replaces the three placeholder cards with
    cards using the exact existing classes; on failure leaves placeholders; on
    zero events renders the single “No upcoming events — check back soon.” card;
  - submits the new join form with `fetch`, showing terminal-style inline
    success/error messages without reload;
  - fetches `/api/config` and fills the Discord button and contact email while
    preserving the existing `#` / placeholder text as fallbacks.
- Minimal HTML additions: the join form and `data-placeholder="contact-email"`
  spans. No existing styling or animation rules are removed or rewritten.
- Minimal CSS additions in the same terminal style for the form and status line.

## Environment variables

- `ADMIN_TOKEN` — required for event admin writes.
- `DISCORD_INVITE_URL` — public Discord invite, fallback `#`.
- `CLUB_CONTACT_EMAIL` — public contact email, fallback `root.club@example.com`.
- `TURSO_DATABASE_URL` — Turso database URL in production.
- `TURSO_AUTH_TOKEN` — Turso auth token in production.

When `TURSO_DATABASE_URL` is absent, the app uses `file:./data/root-club.db`.

## Out of scope

- Team stats, social links, and other `PLACEHOLDER` sections not named in the
  task.
- Any redesign, new frontend framework, or build step.
- Email delivery; the join form only stores and acknowledges the request.

## Verification

- `npm test` runs Node integration tests against a temporary local SQLite file,
  covering event ordering/published filter, admin auth/validation/CRUD, join
  success/duplicate/validation, config fallbacks, and static serving.
- `npm start` serves the site and API locally.
- `vercel.json` routes `/api/*` to the Express app and leaves static assets to
  Vercel's static serving.
