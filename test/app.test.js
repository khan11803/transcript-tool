const assert = require('node:assert/strict');
const { once } = require('node:events');
const { after, before, test } = require('node:test');
const { YoutubeTranscript } = require('youtube-transcript');
const { app } = require('../server');

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
  }
});

test('serves the TranscriptLab application from the configured public directory', async () => {
  const response = await fetch(`${baseUrl}/`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /TranscriptLab – YouTube Transcript Viewer/);
});

test('rejects lookalike hosts and repeated URL parameters as client errors', async () => {
  const lookalike = await fetch(
    `${baseUrl}/api/transcript?url=${encodeURIComponent('https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ')}`
  );
  assert.equal(lookalike.status, 400);

  const repeated = await fetch(
    `${baseUrl}/api/transcript?url=dQw4w9WgXcQ&url=dQw4w9WgXcQ`
  );
  assert.equal(repeated.status, 400);
});

test('rejects invalid language tags and oversized URLs', async () => {
  const invalidLanguage = await fetch(
    `${baseUrl}/api/transcript?url=dQw4w9WgXcQ&lang=${encodeURIComponent('en/../../secret')}`
  );
  assert.equal(invalidLanguage.status, 400);

  const oversizedUrl = new URL(`${baseUrl}/api/transcript`);
  oversizedUrl.searchParams.set('url', 'x'.repeat(2049));
  const oversized = await fetch(oversizedUrl);
  assert.equal(oversized.status, 400);
});

test('does not expose upstream error details to API clients', async t => {
  const originalFetchTranscript = YoutubeTranscript.fetchTranscript;
  YoutubeTranscript.fetchTranscript = async () => {
    throw new Error('internal upstream detail');
  };
  t.after(() => {
    YoutubeTranscript.fetchTranscript = originalFetchTranscript;
  });

  const response = await fetch(`${baseUrl}/api/transcript?url=dQw4w9WgXcQ`);
  const body = await response.json();
  assert.equal(response.status, 500);
  assert.equal(body.error, 'Failed to fetch transcript. Please try again later.');
  assert.equal(Object.hasOwn(body, 'details'), false);
});
