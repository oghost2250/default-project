const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'css/style.css'), 'utf8');
const mainJs = fs.readFileSync(path.join(root, 'js/main.js'), 'utf8');

test('frontend: keeps API wiring hooks and exact fallback strings', () => {
  const js = fs.readFileSync(path.join(root, 'js/backend.js'), 'utf8');

  assert.match(html, /id="join-form"/);
  assert.match(html, /id="join-name"/);
  assert.match(html, /id="join-email"/);
  assert.match(html, /id="join-discord"/);
  assert.match(html, /id="join-status"/);
  assert.match(html, /js\/backend\.js/);
  assert.match(js, /No upcoming events — check back soon\./);
  assert.match(js, /\[OK\] request received — check your email/);
  assert.match(js, /\[ERR\] unable to reach the server — try again/);
  assert.match(js, /event-day/);
  assert.match(js, /event-month/);
  assert.match(js, /event-badge/);
});

test('frontend: keeps the three original placeholder event cards and discord hook', () => {
  assert.equal((html.match(/class="event reveal"/g) || []).length, 3);
  assert.equal((html.match(/data-placeholder="discord-invite"/g) || []).length, 1);
  assert.equal((html.match(/data-placeholder="contact-email"/g) || []).length, 2);
});

test('frontend: keeps the existing theme selectors and animations', () => {
  for (const selector of ['.event-date', '.event-info', '.event-badge', '.reveal.visible', '@keyframes load']) {
    assert.ok(css.includes(selector), `missing ${selector}`);
  }
});

test('frontend: renders dynamic event data with textContent only', () => {
  const js = fs.readFileSync(path.join(root, 'js/backend.js'), 'utf8');

  assert.match(js, /textContent/);
  assert.doesNotMatch(js, /innerHTML/);
});

test('frontend: guards only links whose href attribute is still #', () => {
  assert.match(mainJs, /getAttribute\("href"\)\s*===\s*"#"/);
});
