const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const LANGUAGE_PATTERN = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/;
const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com'
]);

function extractVideoId(value) {
  if (typeof value !== 'string') {
    return null;
  }

  const input = value.trim();
  if (VIDEO_ID_PATTERN.test(input)) {
    return input;
  }

  let url;
  try {
    url = new URL(input);
  } catch {
    return null;
  }

  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
    return null;
  }

  const host = url.hostname.toLowerCase();
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  let videoId = null;

  if (host === 'youtu.be' || host === 'www.youtu.be') {
    videoId = pathname.split('/').filter(Boolean)[0] || null;
  } else if (YOUTUBE_HOSTS.has(host)) {
    if (pathname === '/watch') {
      videoId = url.searchParams.get('v');
    } else {
      const match = pathname.match(/^\/(?:embed|shorts|v|live)\/([^/]+)$/);
      videoId = match ? match[1] : null;
    }
  }

  return videoId && VIDEO_ID_PATTERN.test(videoId) ? videoId : null;
}

function isValidLanguage(value) {
  return typeof value === 'string' && LANGUAGE_PATTERN.test(value);
}

module.exports = { extractVideoId, isValidLanguage };
