const test = require('node:test');
const assert = require('node:assert/strict');
const { createJoinRouter } = require('../src/routes/join');
const { createTestContext } = require('./helpers');

async function setup(t) {
  const ctx = await createTestContext();
  ctx.app.use('/api/join', createJoinRouter({ db: ctx.db }));
  t.after(async () => {
    await ctx.db.client.close();
  });
  return ctx;
}

test('join: POST /api/join stores a valid request', async (t) => {
  const ctx = await setup(t);

  const res = await ctx.request.post('/api/join').send({
    name: 'Ada',
    email: 'ada@zewailcity.edu.eg',
    discord: 'ada#0001'
  }).expect(201);

  assert.deepEqual(res.body, {
    ok: true,
    message: 'request received — check your email'
  });

  const rows = await ctx.db.client.execute('SELECT name, email, discord FROM join_requests');
  assert.equal(rows.rows[0][0], 'Ada');
  assert.equal(rows.rows[0][1], 'ada@zewailcity.edu.eg');
  assert.equal(rows.rows[0][2], 'ada#0001');
});

test('join: POST /api/join requires a name', async (t) => {
  const ctx = await setup(t);

  const res = await ctx.request.post('/api/join').send({
    email: 'ada@zewailcity.edu.eg'
  }).expect(400);

  assert.equal(res.body.error, 'name is required');
});

test('join: POST /api/join rejects an invalid email', async (t) => {
  const ctx = await setup(t);

  await ctx.request.post('/api/join').send({
    name: 'Ada',
    email: 'not-an-email'
  }).expect(400);
});

test('join: POST /api/join defaults discord to an empty string', async (t) => {
  const ctx = await setup(t);

  await ctx.request.post('/api/join').send({
    name: 'Ada',
    email: 'ada@zewailcity.edu.eg'
  }).expect(201);

  const rows = await ctx.db.client.execute('SELECT discord FROM join_requests');
  assert.equal(rows.rows[0][0], '');
});

test('join: POST /api/join rejects a duplicate email', async (t) => {
  const ctx = await setup(t);
  const payload = { name: 'Ada', email: 'ada@zewailcity.edu.eg' };

  await ctx.request.post('/api/join').send(payload).expect(201);
  const res = await ctx.request.post('/api/join').send(payload).expect(409);

  assert.deepEqual(res.body, { error: 'email already registered' });

  const rows = await ctx.db.client.execute('SELECT COUNT(*) FROM join_requests');
  assert.equal(Number(rows.rows[0][0]), 1);
});
