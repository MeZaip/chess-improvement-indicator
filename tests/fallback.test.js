import assert from 'node:assert/strict';
import test from 'node:test';

import { fetchChesscomPlayer, perfsFromFallback } from '../src/providers/chesscom.js';

const json = (b, status = 200) => new Response(JSON.stringify(b), { status });

async function withFetch(handler, fn) {
  const original = globalThis.fetch;
  globalThis.fetch = async (url) => handler(String(url));
  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
  }
}

test('chess.com: broken /stats on an existing account → stats_unavailable, not "user not found"', async () => {
  await withFetch(
    (url) => (url.endsWith('/stats') ? json({ code: 0, message: 'An internal error has occurred.' }, 404) : json({ username: 'gothamchess' })),
    () => assert.rejects(fetchChesscomPlayer('GothamChess'), { code: 'stats_unavailable' }),
  );
});

test('chess.com: unknown account is still not_found', async () => {
  await withFetch(() => json({ code: 0, message: 'User not found' }, 404), () =>
    assert.rejects(fetchChesscomPlayer('nosuchuser'), { code: 'not_found' }));
});

test('chess.com: working /stats is used as before', async () => {
  const stats = { chess_blitz: { last: { rating: 1500, rd: 50 }, record: { win: 10, loss: 5, draw: 1 } } };
  const p = await withFetch((url) => (url.endsWith('/stats') ? json(stats) : json({})), () => fetchChesscomPlayer('x'));
  assert.deepEqual(p.perfs.blitz, { rating: 1500, games: 16, provisional: false });
});

test('fallback numbers from the page are sanitized', () => {
  assert.deepEqual(perfsFromFallback({ bullet: { rating: 2958, games: 13693 }, blitz: { rating: 2889, games: 19979 } }), {
    bullet: { rating: 2958, games: 13693, provisional: false },
    blitz: { rating: 2889, games: 19979, provisional: false },
  });
  assert.equal(perfsFromFallback({ blitz: { rating: '2889', games: 10 } }), null);
  assert.equal(perfsFromFallback({ blitz: { rating: 99999, games: 10 } }), null);
  assert.equal(perfsFromFallback({ classical: { rating: 1500, games: 10 } }), null);
  assert.equal(perfsFromFallback(null), null);
});
