const path = require('node:path');
const express = require('express');
const { createEventsRouter } = require('./routes/events');
const { createJoinRouter } = require('./routes/join');
const { createConfigRouter } = require('./routes/config');

const projectRoot = path.resolve(__dirname, '..');

function clientErrorStatus(error) {
  if (!error || typeof error !== 'object') return 500;
  if (error.type === 'entity.parse.failed') return 400;
  if (error.type === 'entity.too.large') return 413;
  if (Number.isInteger(error.status) && error.status >= 400 && error.status < 500) return error.status;
  return 500;
}

function clientErrorMessage(error) {
  if (error && error.type === 'entity.parse.failed') return 'Malformed JSON';
  if (error && error.type === 'entity.too.large') return 'Request body too large';
  return 'Bad request';
}

function createApp({ db }) {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  app.use(async (req, res, next) => {
    try {
      await db.ready;
      next();
    } catch (error) {
      next(error);
    }
  });

  app.use('/api/events', createEventsRouter({ db }));
  app.use('/api/join', createJoinRouter({ db }));
  app.use('/api/config', createConfigRouter());

  app.use('/api', (req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use(express.static(projectRoot, { index: 'index.html' }));

  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);

    const status = clientErrorStatus(error);
    if (status === 500) {
      return res.status(500).json({ error: 'Internal server error' });
    }

    return res.status(status).json({ error: clientErrorMessage(error) });
  });

  return app;
}

module.exports = { createApp };
