require('dotenv').config();

const { createDb } = require('../src/db');
const { createApp } = require('../src/app');

if (process.env.VERCEL && !process.env.TURSO_DATABASE_URL) {
  throw new Error('TURSO_DATABASE_URL must be configured on Vercel — local SQLite is not persistent');
}

module.exports = createApp({ db: createDb() });
