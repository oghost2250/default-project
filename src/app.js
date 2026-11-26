const path = require('node:path');
const express = require('express');
const { createEventsRouter } = require('./routes/events');
const { createJoinRouter } = require('./routes/join');
const { createConfigRouter } = require('./routes/config');

const projectRoot = path.resolve(__dirname, '..');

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
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp };
