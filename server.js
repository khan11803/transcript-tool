const express = require('express');
const { YoutubeTranscript } = require('youtube-transcript');
const path = require('path');
const { extractVideoId, isValidLanguage } = require('./lib/video');
const TranscriptCache = require('./lib/transcript-cache');

const app = express();
const PORT = process.env.PORT || 3000;
const cache = new TranscriptCache({
  maxEntries: 100,
  maxBytes: 10 * 1024 * 1024,
  ttlMs: 1000 * 60 * 60
});

app.disable('x-powered-by');
app.use(express.static(path.join(__dirname, 'public')));

// API endpoint to fetch transcript
app.get('/api/transcript', async (req, res) => {
  const { url, lang } = req.query;

  if (typeof url !== 'string' || !url.trim()) {
    return res.status(400).json({ error: 'Provide one YouTube URL or video ID.' });
  }
  if (url.length > 2048) {
    return res.status(400).json({ error: 'The YouTube URL is too long.' });
  }
  if (lang !== undefined && !isValidLanguage(lang)) {
    return res.status(400).json({ error: 'Language must be a valid language code, such as en or en-US.' });
  }

  const videoId = extractVideoId(url);
  if (!videoId) {
    return res.status(400).json({ error: 'Provide a valid YouTube URL or 11-character video ID.' });
  }

  const cacheKey = `${videoId}_${lang || 'default'}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    return res.json(cached);
  }

  try {
    const options = lang ? { lang } : {};
    const transcript = await YoutubeTranscript.fetchTranscript(videoId, options);

    if (!Array.isArray(transcript) || transcript.length === 0) {
      return res.status(404).json({
        error: 'No transcript found for this video. The video may not have captions available.'
      });
    }

    const response = {
      videoId,
      language: lang || 'auto',
      segments: transcript.map(segment => ({
        text: segment.text,
        start: segment.offset / 1000,
        duration: segment.duration / 1000
      }))
    };

    cache.set(cacheKey, response);
    return res.json(response);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    console.error('Error fetching transcript:', error);

    if (/could not find captions|no captions/i.test(message)) {
      return res.status(404).json({
        error: 'No captions are available for this video.'
      });
    }

    if (/video unavailable|private/i.test(message)) {
      return res.status(403).json({
        error: 'This video is unavailable or private. Please check the URL and try again.'
      });
    }

    return res.status(500).json({
      error: 'Failed to fetch transcript. Please try again later.'
    });
  }
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`TranscriptLab server running at http://localhost:${PORT}`);
  });
}

module.exports = { app, cache };
