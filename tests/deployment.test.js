const test = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '..');

test('vercel config serves static files and rewrites API routes to the Express function', () => {
  const config = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  assert.equal(config.version, 2);
  assert.equal(config.framework, null);
  assert.equal(config.builds, undefined);
  assert.deepEqual(config.rewrites, [
    { source: '/api/(.*)', destination: '/api/index.js' }
  ]);
});

test('README documents every required env var', () => {
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  for (const name of ['ADMIN_TOKEN', 'DISCORD_INVITE_URL', 'CLUB_CONTACT_EMAIL', 'TURSO_DATABASE_URL', 'TURSO_AUTH_TOKEN']) {
    assert.match(readme, new RegExp(name));
  }
});

test('deployment: Vercel handler refuses to start without a Turso URL', () => {
  const entry = path.join(root, 'api', 'index.js');
  const result = spawnSync(process.execPath, ['-e', `require(${JSON.stringify(entry)})`], {
    cwd: os.tmpdir(),
    env: { ...process.env, VERCEL: '1', TURSO_DATABASE_URL: '' },
    encoding: 'utf8'
  });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /TURSO_DATABASE_URL/);
});
