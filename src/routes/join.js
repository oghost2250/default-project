const express = require('express');
const { asyncHandler, sendError } = require('../http');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateJoin(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'invalid request payload' };
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim() : '';
  const discord = body.discord === undefined || body.discord === null
    ? ''
    : (typeof body.discord === 'string' ? body.discord.trim() : null);

  if (name.length < 2 || name.length > 100) return { error: 'name is required' };
  if (!EMAIL_PATTERN.test(email) || email.length > 254) return { error: 'valid email is required' };
  if (discord === null || discord.length > 100) return { error: 'discord username is invalid' };

  return { value: { name, email: email.toLowerCase(), discord } };
}

function createJoinRouter({ db }) {
  const router = express.Router();

  router.post('/', asyncHandler(async (req, res) => {
    const parsed = validateJoin(req.body);
    if (parsed.error) return sendError(res, 400, parsed.error);

    try {
      await db.client.execute({
        sql: `
          INSERT INTO join_requests (name, email, discord, created_at)
          VALUES (?, ?, ?, ?)
        `,
        args: [
          parsed.value.name,
          parsed.value.email,
          parsed.value.discord,
          new Date().toISOString()
        ]
      });
    } catch (error) {
      if (String(error && error.message).includes('UNIQUE constraint failed')) {
        return sendError(res, 409, 'email already registered');
      }
      throw error;
    }

    return res.status(201).json({
      ok: true,
      message: 'request received — check your email'
    });
  }));

  return router;
}

module.exports = { createJoinRouter, validateJoin };
