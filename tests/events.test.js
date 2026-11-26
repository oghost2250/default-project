const test = require('node:test');
const assert = require('node:assert/strict');
const { createEventsRouter } = require('../src/routes/events');
const { createTestContext, seedEvents, setAdminToken, validEvent } = require('./helpers');

async function setup(t) {
  const ctx = await createTestContext();
  ctx.app.use('/api/events', createEventsRouter({ db: ctx.db }));
  t.after(async () => {
    await ctx.db.client.close();
  });
  return ctx;
}

test('events: GET /api/events returns published upcoming events in date order', async (t) => {
  const ctx = await setup(t);
  await seedEvents(ctx.db.client, [
    { title: 'Later', event_date: '2099-12-31', is_published: 1 },
    { title: 'Soon', event_date: '2099-01-01', is_published: 1 },
    { title: 'Draft', event_date: '2099-01-02', is_published: 0 },
    { title: 'Past', event_date: '2000-01-01', is_published: 1 }
  ]);

  const res = await ctx.request.get('/api/events').expect(200);

  assert.deepEqual(res.body.map((event) => event.title), ['Soon', 'Later']);
  assert.equal(res.body[0].is_published, true);
});

test('events: POST /api/events rejects a missing admin token without inserting', async (t) => {
  const ctx = await setup(t);
  setAdminToken(t);

  await ctx.request.post('/api/events').send(validEvent()).expect(403);

  const rows = await ctx.db.client.execute('SELECT COUNT(*) FROM events');
  assert.equal(Number(rows.rows[0][0]), 0);
});

test('events: POST /api/events rejects a wrong admin token', async (t) => {
  const ctx = await setup(t);
  setAdminToken(t);

  await ctx.request
    .post('/api/events')
    .set('x-admin-token', 'wrong-token')
    .send(validEvent())
    .expect(403);
});

test('events: POST /api/events creates an event with a valid token', async (t) => {
  const ctx = await setup(t);
  const token = setAdminToken(t);

  const res = await ctx.request
    .post('/api/events')
    .set('x-admin-token', token)
    .send(validEvent())
    .expect(201);

  assert.equal(res.body.title, 'Intro to Linux');
  assert.equal(res.body.type, 'workshop');
  assert.equal(res.body.is_published, true);
  assert.ok(res.body.id);

  const rows = await ctx.db.client.execute('SELECT COUNT(*) FROM events');
  assert.equal(Number(rows.rows[0][0]), 1);
});

test('events: POST /api/events rejects invalid payloads', async (t) => {
  const ctx = await setup(t);
  const token = setAdminToken(t);

  const invalidPayloads = [
    validEvent({ type: 'invalid' }),
    validEvent({ event_date: '2099-99-99' }),
    validEvent({ title: '   ' }),
    validEvent({ description: '' })
  ];

  for (const payload of invalidPayloads) {
    await ctx.request
      .post('/api/events')
      .set('x-admin-token', token)
      .send(payload)
      .expect(400);
  }
});

test('events: PUT /api/events/:id updates an event and returns 200', async (t) => {
  const ctx = await setup(t);
  const token = setAdminToken(t);
  const [id] = await seedEvents(ctx.db.client, [validEvent({ is_published: false })]);

  const res = await ctx.request
    .put(`/api/events/${id}`)
    .set('x-admin-token', token)
    .send(validEvent({ title: 'Updated title', event_date: '2099-02-02', is_published: false }))
    .expect(200);

  assert.equal(res.body.title, 'Updated title');
  assert.equal(res.body.event_date, '2099-02-02');
  assert.equal(res.body.is_published, false);
});

test('events: PUT /api/events/:id returns 404 for a missing event', async (t) => {
  const ctx = await setup(t);
  const token = setAdminToken(t);

  await ctx.request
    .put('/api/events/999999')
    .set('x-admin-token', token)
    .send(validEvent())
    .expect(404);
});

test('events: DELETE /api/events/:id removes an event and returns 204', async (t) => {
  const ctx = await setup(t);
  const token = setAdminToken(t);
  const [id] = await seedEvents(ctx.db.client, [validEvent()]);

  await ctx.request
    .delete(`/api/events/${id}`)
    .set('x-admin-token', token)
    .expect(204);

  const rows = await ctx.db.client.execute('SELECT COUNT(*) FROM events');
  assert.equal(Number(rows.rows[0][0]), 0);
});

test('events: DELETE /api/events/:id returns 404 for a missing event', async (t) => {
  const ctx = await setup(t);
  const token = setAdminToken(t);

  await ctx.request
    .delete('/api/events/999999')
    .set('x-admin-token', token)
    .expect(404);
});
