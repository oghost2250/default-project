const fs = require('node:fs');
const path = require('node:path');
const { createClient } = require('@libsql/client');

function localDatabaseUrl() {
  const dbPath = path.join(process.cwd(), 'data', 'root-club.db');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const relativePath = path.relative(process.cwd(), dbPath).replaceAll('\\', '/');
  return `file:./${relativePath}`;
}

function createDb({ url, authToken } = {}) {
  const resolvedUrl = url || process.env.TURSO_DATABASE_URL || localDatabaseUrl();
  const options = { url: resolvedUrl };

  const resolvedToken = authToken || process.env.TURSO_AUTH_TOKEN;
  if (typeof resolvedToken === 'string' && resolvedToken.length > 0) {
    options.authToken = resolvedToken;
  }

  const client = createClient(options);
  const ready = initSchema(client);
  return { client, ready };
}

async function initSchema(client) {
  await client.execute(`
    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      event_date TEXT NOT NULL,
      event_time TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL CHECK (type IN ('workshop','ctf','drill','talk','other')),
      is_published INTEGER NOT NULL DEFAULT 0 CHECK (is_published IN (0,1)),
      created_at TEXT NOT NULL
    )
  `);

  await client.execute(`
    CREATE TABLE IF NOT EXISTS join_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      discord TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    )
  `);
}

module.exports = { createDb };
