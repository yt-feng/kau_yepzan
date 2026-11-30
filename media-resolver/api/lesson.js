const lensIds = require('../lens-ids.json');

const clientOrigins = new Set(['https://tiktalk.ac', 'https://www.tiktalk.ac']);
const localOrigin = /^http:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/;
const minimumLifetimeMs = 90_000;

function expirationMs(url) {
  const signed = url.searchParams.get('auth_key')?.split('-')[0];
  const raw = signed || url.searchParams.get('expiration');
  if (!raw || !/^\d{10}(?:\d{3})?$/.test(raw)) return null;
  return Number(raw) * (raw.length === 10 ? 1000 : 1);
}

function playableSource(playlist, now = Date.now()) {
  for (const quality of ['SD', 'LD', 'HD', 'sd', 'ld', 'hd']) {
    const entry = playlist?.[quality];
    const raw = entry?.play_url || entry?.url;
    if (typeof raw !== 'string') continue;

    let url;
    try {
      url = new URL(raw);
    } catch {
      continue;
    }
    if (url.protocol !== 'https:' || !url.hostname.endsWith('.vzuu.com') ||
        url.username || url.password || url.port) continue;

    const expiresAt = expirationMs(url);
    if (expiresAt && expiresAt - now <= minimumLifetimeMs) continue;
    return { url: url.href, expiresAt };
  }
  return null;
}

async function handler(request, response) {
  const origin = request.headers.origin || '';
  if (clientOrigins.has(origin) || localOrigin.test(origin)) {
    response.setHeader('Access-Control-Allow-Origin', origin);
  }
  response.setHeader('Vary', 'Origin');
  response.setHeader('Cache-Control', 'no-store');
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'method_not_allowed' });
  }
  const id = request.query.id;
  if (typeof id !== 'string' || !Object.hasOwn(lensIds, id)) {
    return response.status(404).json({ error: 'lesson_not_found' });
  }

  try {
    const metadata = await fetch(`https://lens.zhihu.com/api/v4/videos/${lensIds[id]}`, {
      headers: { Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(6_000),
    });
    if (metadata.ok) {
      const data = await metadata.json();
      const now = Date.now();
      const media = playableSource(data.playlist, now);
      if (media) {
        if (media.expiresAt) {
          const seconds = Math.min(120, Math.floor((media.expiresAt - now - minimumLifetimeMs) / 1000));
          response.setHeader('Cache-Control', `public, max-age=0, s-maxage=${seconds}`);
        }
        return response.status(200).json(media);
      }
    }
  } catch {
    // Return one recoverable state for timeouts, upstream failures, and bad metadata.
  }
  return response.status(503).json({ error: 'video_unavailable' });
}

module.exports = handler;
module.exports.playableSource = playableSource;
