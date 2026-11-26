const express = require('express');
const supertest = require('supertest');
const { createDb } = require('../src/db');

async function createTestContext() {
  const db = createDb({ url: 'file::memory:' });
  await db.ready;

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  return { db, app, request: supertest(app) };
}

function validEvent(overrides = {}) {
  return {
    title: 'Intro to Linux',
    description: 'Bring your laptop and leave with a shell.',
    event_date: '2099-01-01',
    event_time: '18:00',
    location: 'Lab 1',
    type: 'workshop',
    is_published: true,
    ...overrides
  };
}

async function seedEvents(client, events) {
  const ids = [];
  for (const event of events) {
    const result = await client.execute({
      sql: `
        INSERT INTO events (
          title, description, event_date, event_time, location,
          type, is_published, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      args: [
        event.title,
        event.description || 'Description',
        event.event_date,
        event.event_time || '',
        event.location || '',
        event.type || 'other',
        event.is_published === undefined ? 0 : Number(event.is_published),
        event.created_at || new Date().toISOString()
      ]
    });
    ids.push(Number(result.lastInsertRowid));
  }
  return ids;
}

function setAdminToken(t, token = 'test-admin-token') {
  const original = process.env.ADMIN_TOKEN;
  process.env.ADMIN_TOKEN = token;
  t.after(() => {
    if (original === undefined) delete process.env.ADMIN_TOKEN;
    else process.env.ADMIN_TOKEN = original;
  });
  return token;
}

module.exports = { createTestContext, validEvent, seedEvents, setAdminToken };
