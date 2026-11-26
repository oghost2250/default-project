const test = require('node:test');
const assert = require('node:assert/strict');
const supertest = require('supertest');
const { createDb } = require('../src/db');
const { createApp } = require('../src/app');

async function setup(t) {
  const db = createDb({ url: 'file::memory:' });
  await db.ready;
  const app = createApp({ db });
  t.after(async () => {
    await db.client.close();
  });
  return { app, request: supertest(app) };
}

function setEnv(t, key, value) {
  const original = process.env[key];
  if (value === undefined) delete process.env[key];
  else process.env[key] = value;
  t.after(() => {
    if (original === undefined) delete process.env[key];
    else process.env[key] = original;
  });
}

test('config: GET /api/config returns public values and never the admin token', async (t) => {
  const { request } = await setup(t);
  setEnv(t, 'DISCORD_INVITE_URL', 'https://discord.gg/root');
  setEnv(t, 'CLUB_CONTACT_EMAIL', 'root@example.com');
  setEnv(t, 'ADMIN_TOKEN', 'super-secret');

  const res = await request.get('/api/config').expect(200);

  assert.deepEqual(res.body, {
    discordInviteUrl: 'https://discord.gg/root',
    contactEmail: 'root@example.com'
  });
  assert.ok(!JSON.stringify(res.body).includes('super-secret'));
});

test('config: GET /api/config falls back to placeholder values', async (t) => {
  const { request } = await setup(t);
  setEnv(t, 'DISCORD_INVITE_URL', undefined);
  setEnv(t, 'CLUB_CONTACT_EMAIL', undefined);

  const res = await request.get('/api/config').expect(200);

  assert.deepEqual(res.body, {
    discordInviteUrl: '#',
    contactEmail: 'root.club@example.com'
  });
});

test('static: GET / returns the ROOT Club index page', async (t) => {
  const { request } = await setup(t);

  const res = await request.get('/').expect(200);

  assert.match(res.text, /ROOT Club \| Zewail City/);
  assert.match(res.text, /id="events"/);
});

test('static: GET /css/style.css is served', async (t) => {
  const { request } = await setup(t);

  const res = await request.get('/css/style.css').expect(200);

  assert.match(res.text, /\.event-badge/);
});

test('static: GET /js/backend.js is served', async (t) => {
  const { request } = await setup(t);

  const res = await request.get('/js/backend.js').expect(200);

  assert.match(res.text, /No upcoming events — check back soon\./);
});

test('api: malformed JSON on /api/join returns 400', async (t) => {
  const { request } = await setup(t);

  const res = await request
    .post('/api/join')
    .set('Content-Type', 'application/json')
    .send('{"name":')
    .expect(400);

  assert.equal(typeof res.body.error, 'string');
});

test('api: malformed JSON on /api/events returns 400', async (t) => {
  const { request } = await setup(t);
  setEnv(t, 'ADMIN_TOKEN', 'secret');

  const res = await request
    .post('/api/events')
    .set('Content-Type', 'application/json')
    .set('x-admin-token', 'secret')
    .send('{"title":')
    .expect(400);

  assert.equal(typeof res.body.error, 'string');
});

test('api: oversized JSON returns 413', async (t) => {
  const { request } = await setup(t);
  const payload = JSON.stringify({
    name: 'Ada',
    email: 'ada@example.com',
    discord: 'x'.repeat(20000)
  });

  const res = await request
    .post('/api/join')
    .set('Content-Type', 'application/json')
    .send(payload)
    .expect(413);

  assert.equal(typeof res.body.error, 'string');
});

test('static: unknown API paths return JSON 404', async (t) => {
  const { request } = await setup(t);

  const res = await request.get('/api/not-real').expect(404);

  assert.deepEqual(res.body, { error: 'Not found' });
});
