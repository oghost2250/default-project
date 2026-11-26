const express = require('express');
const { requireAdmin } = require('../admin');
const { asyncHandler, rowsToObjects, sendError, serializeEvent } = require('../http');

const EVENT_TYPES = new Set(['workshop', 'ctf', 'drill', 'talk', 'other']);

function isRealDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function validateEvent(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'invalid event payload' };
  }

  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const eventDate = typeof body.event_date === 'string' ? body.event_date.trim() : '';
  const eventTime = body.event_time === undefined || body.event_time === null
    ? ''
    : (typeof body.event_time === 'string' ? body.event_time.trim() : null);
  const location = body.location === undefined || body.location === null
    ? ''
    : (typeof body.location === 'string' ? body.location.trim() : null);
  const type = typeof body.type === 'string' ? body.type.trim() : '';

  if (!title || title.length > 200) return { error: 'title is required (max 200 chars)' };
  if (!description || description.length > 2000) return { error: 'description is required (max 2000 chars)' };
  if (!isRealDate(eventDate)) return { error: 'event_date must be a real YYYY-MM-DD date' };
  if (eventTime === null || eventTime.length > 50) return { error: 'event_time is invalid' };
  if (location === null || location.length > 200) return { error: 'location is invalid' };
  if (!EVENT_TYPES.has(type)) return { error: 'type is invalid' };

  let isPublished = 0;
  if (typeof body.is_published === 'boolean') {
    isPublished = body.is_published ? 1 : 0;
  } else if (body.is_published === 1 || body.is_published === '1') {
    isPublished = 1;
  } else if (body.is_published === 0 || body.is_published === '0' || body.is_published === undefined) {
    isPublished = 0;
  } else {
    return { error: 'is_published must be a boolean or 0/1' };
  }

  return {
    value: {
      title,
      description,
      event_date: eventDate,
      event_time: eventTime,
      location,
      type,
      is_published: isPublished
    }
  };
}

function createEventsRouter({ db }) {
  const router = express.Router();

  async function findEvent(id) {
    const result = await db.client.execute({
      sql: 'SELECT * FROM events WHERE id = ?',
      args: [id]
    });
    const row = rowsToObjects(result)[0];
    return row ? serializeEvent(row) : null;
  }

  router.get('/', asyncHandler(async (req, res) => {
    const today = new Date().toISOString().slice(0, 10);
    const result = await db.client.execute({
      sql: `
        SELECT * FROM events
        WHERE is_published = 1 AND event_date >= ?
        ORDER BY event_date ASC, id ASC
      `,
      args: [today]
    });
    res.json(rowsToObjects(result).map(serializeEvent));
  }));

  router.post('/', requireAdmin, asyncHandler(async (req, res) => {
    const parsed = validateEvent(req.body);
    if (parsed.error) return sendError(res, 400, parsed.error);

    const result = await db.client.execute({
      sql: `
        INSERT INTO events (
          title, description, event_date, event_time, location,
          type, is_published, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      args: [
        parsed.value.title,
        parsed.value.description,
        parsed.value.event_date,
        parsed.value.event_time,
        parsed.value.location,
        parsed.value.type,
        parsed.value.is_published,
        new Date().toISOString()
      ]
    });

    const event = await findEvent(Number(result.lastInsertRowid));
    return res.status(201).json(event);
  }));

  router.put('/:id', requireAdmin, asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'invalid event id');

    const existing = await findEvent(id);
    if (!existing) return sendError(res, 404, 'event not found');

    const parsed = validateEvent(req.body);
    if (parsed.error) return sendError(res, 400, parsed.error);

    await db.client.execute({
      sql: `
        UPDATE events SET
          title = ?, description = ?, event_date = ?, event_time = ?,
          location = ?, type = ?, is_published = ?
        WHERE id = ?
      `,
      args: [
        parsed.value.title,
        parsed.value.description,
        parsed.value.event_date,
        parsed.value.event_time,
        parsed.value.location,
        parsed.value.type,
        parsed.value.is_published,
        id
      ]
    });

    return res.json(await findEvent(id));
  }));

  router.delete('/:id', requireAdmin, asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) return sendError(res, 400, 'invalid event id');

    const result = await db.client.execute({
      sql: 'DELETE FROM events WHERE id = ?',
      args: [id]
    });

    if (Number(result.rowsAffected) === 0) return sendError(res, 404, 'event not found');
    return res.status(204).end();
  }));

  return router;
}

module.exports = { createEventsRouter, serializeEvent, validateEvent };
