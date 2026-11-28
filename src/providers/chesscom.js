import { ProviderError, checkResponse } from './errors.js';

// https://www.chess.com/news/view/published-data-api#pubapi-endpoint-player-stats
// Note: chess.com refreshes these endpoints at most once every ~24h.
// Note: chess.com serves these from a CDN and refreshes them at most every
// 12–24 h, so a fresh request can still return slightly old ratings.
export async function fetchChesscomPlayer(username, { fresh = false } = {}) {
  const base = `https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}`;
  const init = { cache: fresh ? 'no-cache' : 'default', credentials: 'omit' }; // never send the user's chess.com cookies
  const res = await fetch(`${base}/stats`, init);
  if (res.status === 404 || res.status >= 500) {
    // Some existing accounts (e.g. gothamchess, Nov 2026) get a 404
    // "internal error" from /stats. Tell "no such user" apart from
    // "stats endpoint broken" by asking for the profile itself.
    const profile = await fetch(base, init).catch(() => null);
    if (profile?.ok) throw new ProviderError('stats_unavailable');
  }
  return normalizeChesscom(username, await checkResponse(res).json());
}

/**
 * Fallback when /stats is broken: the content script reads the numbers from
 * chess.com's own profile-page data and sends {bullet|blitz|rapid: {rating,
 * games}}. Accept only plausible integers; returns perfs or null.
 */
export function perfsFromFallback(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const perfs = {};
  for (const tc of ['bullet', 'blitz', 'rapid']) {
    const p = raw[tc];
    if (!p || !Number.isInteger(p.rating) || !Number.isInteger(p.games)) continue;
    if (p.rating < 100 || p.rating > 3500 || p.games <= 0 || p.games > 5_000_000) continue;
    perfs[tc] = { rating: p.rating, games: p.games, provisional: false };
  }
  return Object.keys(perfs).length ? perfs : null;
}

/** Like fetchChesscomPlayer, but returns null instead of throwing (for optional lookups). */
export async function tryFetchChesscomPlayer(username, opts) {
  try {
    return await fetchChesscomPlayer(username, opts);
  } catch {
    return null;
  }
}

const KEYS = { bullet: 'chess_bullet', blitz: 'chess_blitz', rapid: 'chess_rapid' };

// chess.com has no "provisional" flag; a high RD is the closest signal.
const PROVISIONAL_RD = 150;

export function normalizeChesscom(username, data) {
  const perfs = {};
  for (const [tc, key] of Object.entries(KEYS)) {
    const s = data[key];
    if (!s?.last || !s.record) continue;
    const { win = 0, loss = 0, draw = 0 } = s.record;
    const games = win + loss + draw;
    if (games === 0) continue;
    perfs[tc] = {
      rating: s.last.rating,
      games,
      provisional: (s.last.rd ?? 0) >= PROVISIONAL_RD,
    };
  }

  return {
    platform: 'chesscom',
    username,
    perfs,
    // chess.com does not expose playtime → estimated from games per time class.
    playTimeSeconds: null,
  };
}
