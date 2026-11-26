# ROOT Club Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Wire the existing static ROOT Club site to an Express API with SQLite/Turso-backed events, join requests, and public config while preserving the current design.

**Architecture:** Express exposes `/api/*` and serves the static frontend from the project root. `@libsql/client` uses a local SQLite file in development and Turso in production. Vercel serves static files directly and rewrites `/api/*` to the Express function at `api/index.js`.

**Tech Stack:** Node.js (CommonJS), Express 4, `@libsql/client`, supertest, `node:test`, vanilla JS, Vercel.

**Spec:** `docs/design.md`

## Global Constraints

- "Do NOT redesign the frontend or change its theme (black / #E10600 / white, terminal aesthetic)."
- "Keep all existing animations and styling intact."
- "Vanilla JS only on the frontend, no framework, no new build step for the static part."
- "Keep the site fully functional if the API is unreachable (graceful fallback to the existing placeholder content)."
- "Placeholders marked with PLACEHOLDER comments in index.html and the data-placeholder attributes are intentional: replace them only with real data from the APIs above, never with invented facts."
- Event types are exactly `workshop | ctf | drill | talk | other`.
- Admin writes require `x-admin-token`; admin token must not be exposed by any public endpoint.
- Deployment target chosen by the user: Vercel + Turso (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`).

## Review Focus

- API unreachable: frontend must leave event placeholders and `#` / placeholder contact text intact; covered in `Task 5` frontend guard test and runtime fallback code.
- Zero published events: frontend must render one card with exactly `No upcoming events — check back soon.`; covered in `Task 5`.
- Invalid/duplicate join input: server must reject malformed email/name with `400` and duplicate email with `409`, and frontend must show inline errors without reload; covered in `Task 3` and `Task 5`.
- Missing or wrong admin token: every event write must return `403` and must not mutate data; covered in `Task 2`.
- Vercel persistence: production must use Turso env vars rather than a local SQLite file; covered in `Task 6` config/env test.

---

### Task 1: Project scaffold and database layer

**Files:**
- Create: `package.json`
- Create: `.gitignore`
- Create: `.env.example`
- Create: `src/db.js`
- Test: `tests/db.test.js`

**Interfaces:**
- Consumes: `@libsql/client`.
- Produces: `createDb({ url, authToken }) -> { client, ready }`, where `ready` resolves after idempotent schema creation.

- [ ] **Step 1: Write the failing test**

```js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createDb } = require('../src/db');

test('createDb creates events and join_requests tables', async () => {
  const dir = fs.mkdtempSync(path.join(process.cwd(), '.tmp-db-'));
  const dbPath = path.join(dir, 'test.db');
  const url = 'file:' + path.relative(process.cwd(), dbPath).replaceAll('\\', '/');
  const db = createDb({ url });
  try {
    await db.ready;
    const tables = await db.client.execute(
      "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
    );
    const names = tables.rows.map((row) => row[0]);
    assert.deepEqual(names, ['events', 'join_requests']);
  } finally {
    await db.client.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- --test-name-pattern="createDb creates"`
Expected: FAIL because `src/db.js` does not exist.

- [ ] **Step 3: Implement `createDb` and scaffold files**

Create `package.json` with CommonJS, scripts `start`, `dev`, `test`, dependencies `express` and `@libsql/client`, devDependency `supertest`, and `test` script `node --test`.

Create `.gitignore` containing `node_modules/`, `data/`, `.tmp-db-*`, `.vercel`, and `.env`.

Create `.env.example` containing `ADMIN_TOKEN=`, `DISCORD_INVITE_URL=`, `CLUB_CONTACT_EMAIL=`, `TURSO_DATABASE_URL=`, and `TURSO_AUTH_TOKEN=` with comments identifying production-only Turso vars.

Implement `src/db.js`:
- `createDb({ url, authToken } = {})`.
- Default URL: `file:${relative path to data/root-club.db with forward slashes}`; create the `data` directory with `fs.mkdirSync`.
- Pass `authToken` only when it is a non-empty string.
- Store `ready = initSchema(client)`.
- `initSchema` executes the two `CREATE TABLE IF NOT EXISTS` statements from `docs/design.md`, preserving the exact column names, types, checks, and `UNIQUE(email)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- --test-name-pattern="createDb creates"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add package.json .gitignore .env.example src/db.js tests/db.test.js
git commit -m "feat: add Express scaffold and SQLite database layer"
```

---

### Task 2: Events API

**Files:**
- Create: `src/http.js`
- Create: `src/admin.js`
- Create: `src/routes/events.js`
- Test: `tests/events.test.js`

**Interfaces:**
- Consumes: `db.client` and `db.ready` from `Task 1`.
- Produces: `createEventsRouter({ db })`; `serializeEvent(row)` returning JSON with boolean `is_published`; `requireAdmin` middleware.

- [ ] **Step 1: Write the failing tests**

```js
test('GET /api/events returns published upcoming events in date order', async (request, db) => {
  await seedEvents(db.client, [
    { title: 'Later', event_date: '2099-12-31', is_published: 1 },
    { title: 'Soon', event_date: '2099-01-01', is_published: 1 },
    { title: 'Draft', event_date: '2099-01-02', is_published: 0 },
    { title: 'Past', event_date: '2000-01-01', is_published: 1 }
  ]);
  const res = await request.get('/api/events').expect(200);
  assert.deepEqual(res.body.map((e) => e.title), ['Soon', 'Later']);
  assert.equal(res.body[0].is_published, true);
});
```

Also add tests asserting:
- `POST /api/events` without `x-admin-token` returns `403` and does not insert.
- `POST /api/events` with a wrong token returns `403`.
- `POST /api/events` with a valid token and valid body returns `201` and the created event.
- Invalid `type`, invalid `event_date`, missing `title`, or empty `description` returns `400`.
- `PUT /api/events/:id` with a valid token updates the event and returns `200`.
- `PUT /api/events/999999` returns `404`.
- `DELETE /api/events/:id` with a valid token returns `204` and removes the row.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- --test-name-pattern="events"`
Expected: FAIL because the router does not exist.

- [ ] **Step 3: Implement validation, auth, and CRUD**

Implement `src/http.js` with:
- `rowsToObjects(result)`.
- `serializeEvent(row)` converting `is_published` to boolean and returning exactly the spec fields.
- `sendError(res, status, message)` returning `{ error: message }`.

Implement `src/admin.js` with `requireAdmin`:
- Read `req.get('x-admin-token')`.
- Deny when `ADMIN_TOKEN` is unset or the header is missing/mismatched.
- Compare with `crypto.timingSafeEqual` after matching Buffer lengths.
- Return `403 { error: 'admin token required' }`.

Implement `src/routes/events.js` with `createEventsRouter({ db })`:
- `GET /`: query `is_published = 1 AND event_date >= ?` using today's UTC `YYYY-MM-DD`, ordered by `event_date ASC, id ASC`; respond with serialized rows.
- `POST /`: `requireAdmin`, validate body, insert, respond `201` with serialized event.
- `PUT /:id`: `requireAdmin`, validate body, update, respond `200` with serialized event or `404`.
- `DELETE /:id`: `requireAdmin`, delete, respond `204` or `404`.
- Validation rules: `title` non-empty ≤ 200 chars; `description` non-empty ≤ 2000 chars; `event_date` matches `/^\d{4}-\d{2}-\d{2}$/` and is a real UTC date; `event_time` ≤ 50 chars; `location` ≤ 200 chars; `type` in the allowed enum; `is_published` is boolean or `0`/`1`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- --test-name-pattern="events"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/http.js src/admin.js src/routes/events.js tests/events.test.js
git commit -m "feat: add events API with admin CRUD"
```

---

### Task 3: Join request API

**Files:**
- Create: `src/routes/join.js`
- Test: `tests/join.test.js`

**Interfaces:**
- Consumes: `db.client` and `db.ready` from `Task 1`; helpers from `src/http.js`.
- Produces: `createJoinRouter({ db })`.

- [ ] **Step 1: Write the failing tests**

```js
test('POST /api/join stores a valid request', async (request, db) => {
  const res = await request.post('/api/join').send({
    name: 'Ada',
    email: 'ada@zewailcity.edu.eg',
    discord: 'ada#0001'
  }).expect(201);
  assert.deepEqual(res.body, {
    ok: true,
    message: 'request received — check your email'
  });
  const rows = await db.client.execute('SELECT name, email, discord FROM join_requests');
  assert.equal(rows.rows[0][0], 'Ada');
  assert.equal(rows.rows[0][1], 'ada@zewailcity.edu.eg');
  assert.equal(rows.rows[0][2], 'ada#0001');
});
```

Also add tests asserting:
- Missing `name` returns `400`.
- Invalid `email` returns `400`.
- Omitted `discord` stores an empty string.
- Reusing the same email returns `409` with `{ error: 'email already registered' }`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- --test-name-pattern="join"`
Expected: FAIL because the router does not exist.

- [ ] **Step 3: Implement `createJoinRouter`**

Validate:
- `name`: trimmed string, 2–100 chars.
- `email`: trimmed string, simple email regex `/^[^\s@]+@[^\s@]+\.[^\s@]+$/`, ≤ 254 chars.
- `discord`: optional string ≤ 100 chars; default `''`.

Insert into `join_requests` and catch SQLite `UNIQUE constraint failed` as `409 { error: 'email already registered' }`. Success response must be exactly `{ ok: true, message: 'request received — check your email' }` with status `201`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- --test-name-pattern="join"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/routes/join.js tests/join.test.js
git commit -m "feat: add join request API"
```

---

### Task 4: Config API and Express app wiring

**Files:**
- Create: `src/routes/config.js`
- Create: `src/app.js`
- Create: `src/server.js`
- Create: `api/index.js`
- Test: `tests/app.test.js`

**Interfaces:**
- Consumes: routers from `Tasks 2–3` and `db` from `Task 1`.
- Produces: `createApp({ db }) -> express.Application`; `server.js` starts local server; `api/index.js` exports the Vercel handler.

- [ ] **Step 1: Write the failing tests**

```js
test('GET /api/config returns public values and never the admin token', async (request) => {
  process.env.DISCORD_INVITE_URL = 'https://discord.gg/root';
  process.env.CLUB_CONTACT_EMAIL = 'root@example.com';
  process.env.ADMIN_TOKEN = 'super-secret';
  const res = await request.get('/api/config').expect(200);
  assert.deepEqual(res.body, {
    discordInviteUrl: 'https://discord.gg/root',
    contactEmail: 'root@example.com'
  });
  assert.ok(!JSON.stringify(res.body).includes('super-secret'));
});

test('GET /api/config falls back to placeholder values', async (request) => {
  delete process.env.DISCORD_INVITE_URL;
  delete process.env.CLUB_CONTACT_EMAIL;
  const res = await request.get('/api/config').expect(200);
  assert.deepEqual(res.body, {
    discordInviteUrl: '#',
    contactEmail: 'root.club@example.com'
  });
});
```

Also add a test that `GET /` returns the static `index.html`, `GET /js/backend.js` exists after `Task 5`, and unknown `/api/*` paths return `404 { error: 'Not found' }`.

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- --test-name-pattern="config|static"`
Expected: FAIL because app/config files do not exist.

- [ ] **Step 3: Implement app, config route, server, and Vercel handler**

Implement `src/routes/config.js` with `createConfigRouter()`:
- `GET /` returns `{ discordInviteUrl, contactEmail }`.
- Defaults are `'#'` and `'root.club@example.com'`.
- No other env vars are read or returned.

Implement `src/app.js` with `createApp({ db })`:
- `app.disable('x-powered-by')`.
- `app.use(express.json({ limit: '16kb' }))`.
- One readiness middleware that awaits `db.ready` before API routes.
- Mount `/api/events`, `/api/join`, `/api/config`.
- Serve static files from the project root using `express.static(projectRoot, { index: 'index.html' })`.
- JSON 404 handler and final error handler.

Implement `src/server.js` to call `createApp({ db: createDb() })`, read `PORT` (default `3000`), and listen.

Implement `api/index.js` as `module.exports = createApp({ db: createDb() })`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- --test-name-pattern="config|static"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/routes/config.js src/app.js src/server.js api/index.js tests/app.test.js
git commit -m "feat: wire Express app and config endpoint"
```

---

### Task 5: Frontend integration

**Files:**
- Create: `js/backend.js`
- Modify: `index.html` (add form IDs, config placeholders, script tag)
- Modify: `css/style.css` (add join form styles only)
- Modify: `js/main.js` (placeholder click guard)
- Test: `tests/frontend.test.js`

**Interfaces:**
- Consumes: `/api/events`, `/api/join`, `/api/config` contracts from `Tasks 2–4`.
- Produces: browser behavior only; no JS module exports required.

- [ ] **Step 1: Write the failing static guard tests**

```js
test('frontend keeps API wiring hooks and exact fallback strings', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const js = fs.readFileSync(path.join(root, 'js/backend.js'), 'utf8');
  assert.match(html, /id="join-name"/);
  assert.match(html, /id="join-email"/);
  assert.match(html, /id="join-discord"/);
  assert.match(html, /js\/backend\.js/);
  assert.match(js, /No upcoming events — check back soon\./);
  assert.match(js, /\[OK\] request received — check your email/);
  assert.match(js, /event-day/);
  assert.match(js, /event-month/);
  assert.match(js, /event-badge/);
});
```

Also add tests asserting:
- `index.html` still contains exactly the three original hardcoded `.event` placeholder cards and `data-placeholder="discord-invite"`.
- `css/style.css` still contains `.event-date`, `.event-info`, `.event-badge`, `.reveal.visible`, and `@keyframes load`.
- `js/backend.js` uses `textContent` for dynamic event data (no `innerHTML` with API values).

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- --test-name-pattern="frontend"`
Expected: FAIL because `js/backend.js` and form IDs do not exist.

- [ ] **Step 3: Add minimal HTML/CSS and implement `js/backend.js`**

HTML:
- Add a `<form class="join-form" id="join-form">` in `#join` with `name`, `email`, `discord` inputs and a `type="submit"` button.
- Add `<p class="join-status mono" id="join-status" role="status" aria-live="polite"></p>`.
- Wrap the join-note email in `<span data-placeholder="contact-email">root.club@example.com</span>`.
- Add a small footer contact line with the same `data-placeholder="contact-email"` span.
- Add `<script src="js/backend.js"></script>` after `js/main.js`.

CSS:
- Append only new rules for `.join-form`, `.join-form label`, `.join-form input`, `.join-form button`, `.join-status`, `.join-status.ok`, `.join-status.err`, and a max-width mobile rule. Use existing CSS variables only.

`js/main.js`:
- Change the dead-link handler so it prevents default only when the link's current `href` attribute is still `'#'`. This lets `/api/config` set a real Discord URL later.

`js/backend.js`:
- Define `safeFetchJson(url, options)` that returns `null` on network/parse/non-2xx errors.
- Events: on success, replace all children of `#events .events`; render each event with the exact classes `.event`, `.event-date`, `.event-day`, `.event-month`, `.event-info`, `.event-title`, `.event-desc`, `.event-meta`, `.event-badge`, adding `reveal visible`. Format day as two digits and month as three uppercase letters. On zero events, render one card with the exact title `No upcoming events — check back soon.`. On fetch failure, do nothing.
- Join: on submit, prevent default, disable button, post JSON, show `[OK] request received — check your email` on success and `[ERR] ${error}` on API error or `[ERR] unable to reach the server — try again` on network failure. Reset the form on success only.
- Config: on load, fetch `/api/config`; set every `[data-placeholder="discord-invite"]` href only when the returned value is not `#`; set every `[data-placeholder="contact-email"]` text and `mailto:` href only when a real email is returned.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- --test-name-pattern="frontend"`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add index.html css/style.css js/main.js js/backend.js tests/frontend.test.js
git commit -m "feat: wire frontend to backend APIs"
```

---

### Task 6: Deployment, README, and final verification

**Files:**
- Create: `vercel.json`
- Create: `README.md`
- Modify: `package.json` (engines field)
- Test: `tests/deployment.test.js`

**Interfaces:**
- Consumes: `api/index.js` from `Task 4`.
- Produces: deployable Vercel project and documented env vars.

- [ ] **Step 1: Write the failing deployment guard tests**

```js
test('vercel config rewrites API routes to the Express function', () => {
  const config = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  assert.equal(config.version, 2);
  assert.deepEqual(config.builds, [{ src: 'api/index.js', use: '@vercel/node' }]);
  assert.deepEqual(config.rewrites, [
    { source: '/api/(.*)', destination: '/api/index.js' }
  ]);
});

test('README documents every required env var', () => {
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  for (const name of ['ADMIN_TOKEN', 'DISCORD_INVITE_URL', 'CLUB_CONTACT_EMAIL', 'TURSO_DATABASE_URL', 'TURSO_AUTH_TOKEN']) {
    assert.match(readme, new RegExp(name));
  }
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- --test-name-pattern="vercel|README"`
Expected: FAIL because deployment files do not exist.

- [ ] **Step 3: Add deployment config and docs**

Create `vercel.json` exactly as asserted by the test.

Add `engines: { "node": ">=20" }` to `package.json`.

Create `README.md` with:
- local setup (`npm install`, copy `.env.example` to `.env`, `npm start`);
- API endpoint table from `docs/design.md`;
- admin examples using `x-admin-token`;
- Turso/Vercel steps and the five env vars;
- explicit note that local development uses `data/root-club.db` and production uses Turso;
- graceful fallback behavior summary.

- [ ] **Step 4: Run full verification**

Run: `npm test`
Expected: all tests PASS.

Run: `npm start`
Expected: server starts and `curl http://localhost:3000/` returns the ROOT Club HTML.

- [ ] **Step 5: Commit**

```bash
git add vercel.json README.md package.json tests/deployment.test.js
git commit -m "feat: add Vercel deployment config and README"
```
