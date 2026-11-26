const test = require('node:test');
const assert = require('node:assert/strict');
const { createDb } = require('../src/db');

test('createDb creates events and join_requests tables', async () => {
  const db = createDb({ url: 'file::memory:' });
  try {
    await db.ready;
    const tables = await db.client.execute(
      "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
    );
    const names = tables.rows.map((row) => row[0]).filter((name) => !name.startsWith('sqlite_'));
    assert.deepEqual(names, ['events', 'join_requests']);
  } finally {
    await db.client.close();
  }
});
