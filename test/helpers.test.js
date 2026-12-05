const assert = require('node:assert/strict');
const test = require('node:test');
const { extractVideoId, isValidLanguage } = require('../lib/video');
const TranscriptCache = require('../lib/transcript-cache');
const { escapeHtml, highlightText } = require('../public/text');

test('extracts IDs from supported YouTube URL formats and direct IDs', () => {
  const id = 'dQw4w9WgXcQ';
  const urls = [
    id,
    `https://www.youtube.com/watch?v=${id}`,
    `https://youtu.be/${id}?t=30`,
    `https://m.youtube.com/shorts/${id}`,
    `https://www.youtube-nocookie.com/embed/${id}`
  ];

  for (const value of urls) {
    assert.equal(extractVideoId(value), id);
  }
});

test('rejects malformed or non-YouTube video references', () => {
  assert.equal(extractVideoId('https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ'), null);
  assert.equal(extractVideoId('https://youtube.com/watch?v=too-short'), null);
  assert.equal(extractVideoId('not a URL'), null);
  assert.equal(extractVideoId(['dQw4w9WgXcQ']), null);
});

test('validates language tags before forwarding them upstream', () => {
  assert.equal(isValidLanguage('en'), true);
  assert.equal(isValidLanguage('pt-BR'), true);
  assert.equal(isValidLanguage('en/../../secret'), false);
  assert.equal(isValidLanguage(['en']), false);
});

test('escapes transcript markup while preserving search highlighting', () => {
  assert.equal(
    highlightText('<script>alert(1)</script>', 'script'),
    '&lt;<mark>script</mark>&gt;alert(1)&lt;/<mark>script</mark>&gt;'
  );
  assert.equal(escapeHtml('"&\''), '&quot;&amp;&#39;');
});

test('expires entries and evicts least-recently-used cache entries', () => {
  const cache = new TranscriptCache({ maxEntries: 2, maxBytes: 1000, ttlMs: 100 });
  cache.set('first', 1, 0);
  cache.set('second', 2, 0);
  assert.equal(cache.get('first', 50), 1);
  cache.set('third', 3, 50);

  assert.equal(cache.get('second', 50), undefined);
  assert.equal(cache.get('first', 50), 1);
  assert.equal(cache.get('third', 150), undefined);
});

test('does not cache a response larger than the configured byte limit', () => {
  const cache = new TranscriptCache({ maxEntries: 2, maxBytes: 10, ttlMs: 100 });
  cache.set('large', { transcript: 'x'.repeat(20) }, 0);

  assert.equal(cache.get('large', 1), undefined);
  assert.equal(cache.currentBytes, 0);
});
