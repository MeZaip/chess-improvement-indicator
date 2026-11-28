// Enrich calibration records with their CONFIRMED account on the other
// platform, using exactly the same rule as the extension (src/core/linking.js).
//
// lichess records:  re-fetch profiles in bulk (300/request) → createdAt +
//                   chess.com links → fetch the linked chess.com stats.
// chesscom records: look up the same name on Lichess in bulk → keep it only
//                   if that Lichess profile links back to this chess.com name.
//
// Progress is recorded after EVERY bulk request (records are mutated in place
// and `save()` is called), so a rate limit or Ctrl+C never loses the batches
// that already succeeded.

import { normalizeChesscom } from '../../src/providers/chesscom.js';
import { normalizeLichess } from '../../src/providers/lichess.js';
import { chesscomLinksFromLichessProfile } from '../../src/core/linking.js';

export const BULK_MAX = 300;

/** Lichess usernames: 2–20 chars, letters/digits/_/-, starting and ending with a letter or digit. */
export const isValidLichessName = (name) => name.length >= 2 && name.length <= 20 && /^[a-z0-9][a-z0-9_-]*[a-z0-9]$/i.test(name);

/**
 * Bulk Lichess lookup, one batch at a time. For every batch that got a valid
 * response, `onBatch(batchIds, usersById)` is awaited before the next request:
 * an id in the batch but not in `usersById` really doesn't exist. A failed
 * (non-429) batch is skipped and retried on the next run; a persistent 429
 * throws RateLimitedError after the earlier batches have been handled.
 */
async function lichessBulk(client, ids, log, onBatch) {
  for (let i = 0; i < ids.length; i += BULK_MAX) {
    const batch = ids.slice(i, i + BULK_MAX);
    const res = await client.lichess.request('https://lichess.org/api/users', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain', Accept: 'application/json' },
      body: batch.join(','),
    });
    if (!res.ok) {
      log(`  lichess bulk: HTTP ${res.status} – ${batch.length} players left for the next run`);
      continue;
    }
    const users = new Map();
    for (const u of await res.json()) users.set(u.id, u);
    await onBatch(batch, users);
  }
}

const LOOKUP_FAILED = Symbol('lookup failed');

/** chess.com stats; null = no such account, LOOKUP_FAILED = try again later. */
async function chesscomStats(client, name) {
  const res = await client.chesscom.request(`https://api.chess.com/pub/player/${encodeURIComponent(name)}/stats`, {
    headers: { Accept: 'application/json' },
  });
  if (res.status === 404 || res.status === 410) return null;
  if (!res.ok) return LOOKUP_FAILED;
  return normalizeChesscom(name, await res.json());
}

function lichessPerfs(u) {
  try {
    return normalizeLichess(u).perfs;
  } catch {
    return null; // closed / ToS violation
  }
}

/**
 * @param {object[]} records  rows of data/raw/<platform>.jsonl (mutated in place)
 * @param {{lichess:{request}, chesscom:{request}}} client
 * @param {{log?:Function, save?:Function}} [opts]  save() is called after each batch
 * @returns {{checked:number, linked:number, pending:number}}
 */
export async function linkRecords(platform, records, client, { log = console.error, save = () => {} } = {}) {
  const todo = records.filter((r) => !r.linkCheckedAt);
  const now = new Date().toISOString();
  let linked = 0;
  let checked = 0;

  if (platform === 'lichess') {
    // newer records already carry createdAt + chesscomLinks from collection
    const refetch = todo.filter((r) => !Array.isArray(r.chesscomLinks));
    const byName = new Map(refetch.map((r) => [r.username.toLowerCase(), r]));
    await lichessBulk(client, [...byName.keys()], log, async (batch, users) => {
      for (const id of batch) {
        const r = byName.get(id);
        const u = users.get(id);
        r.createdAt = u?.createdAt ?? r.createdAt ?? null;
        r.chesscomLinks = u ? chesscomLinksFromLichessProfile(u.profile) : []; // missing = closed account
      }
      save();
    });
    for (const r of todo) {
      if (!Array.isArray(r.chesscomLinks)) continue; // failed batch – retried next run
      let link = null;
      if (r.chesscomLinks.length === 1) {
        const other = await chesscomStats(client, r.chesscomLinks[0]);
        if (other === LOOKUP_FAILED) continue; // retried next run
        if (other && Object.keys(other.perfs).length) {
          link = { platform: 'chesscom', username: other.username, perfs: other.perfs, status: 'confirmed' };
          linked++;
        }
      }
      r.linked = link;
      r.linkCheckedAt = now;
      if (++checked % 500 === 0) {
        log(`  ${checked}/${todo.length} checked, ${linked} linked`);
        save();
      }
    }
  } else if (platform === 'chesscom') {
    // names that can't exist on Lichess need no request
    const byName = new Map();
    for (const r of todo) {
      const name = r.username.toLowerCase();
      if (isValidLichessName(name)) byName.set(name, r);
      else {
        r.linked = null;
        r.linkCheckedAt = now;
        checked++;
      }
    }
    if (checked) save();
    await lichessBulk(client, [...byName.keys()], log, async (batch, users) => {
      for (const name of batch) {
        const r = byName.get(name);
        const u = users.get(name);
        r.linked = null;
        if (u && chesscomLinksFromLichessProfile(u.profile).includes(name)) {
          const perfs = lichessPerfs(u);
          if (perfs && Object.keys(perfs).length) {
            r.linked = { platform: 'lichess', username: u.username, perfs, status: 'confirmed' };
            linked++;
          }
        }
        r.linkCheckedAt = now;
        checked++;
      }
      save();
      log(`  ${checked}/${todo.length} checked, ${linked} linked`);
    });
  }
  return { checked, linked, pending: todo.length - checked };
}
