#!/usr/bin/env node
// Add confirmed cross-platform accounts to the calibration sample.
//
//   node tools/link.js            both files in data/raw/
//   node tools/link.js lichess    one platform
//   node tools/link.js --force    re-check everyone (e.g. after a bad run)
//   node tools/link.js --interval=60   seconds between Lichess bulk requests (default 90)
//
// Idempotent: records already checked are skipped, and players whose lookup
// failed (rate limit, network) stay unchecked – just run it again.
// Run it BEFORE `npm run fit`.

import fs from 'node:fs';
import path from 'node:path';

import { createClient } from './lib/http.js';
import { linkRecords } from './lib/link.js';

const args = process.argv.slice(2);
const force = args.includes('--force');
// seconds between Lichess bulk requests (300 names each); default stays well
// under Lichess' per-IP budget for bulk lookups. Lower it with a token if you like.
const intervalArg = args.find((a) => a.startsWith('--interval='));
const intervalS = intervalArg ? Number(intervalArg.split('=')[1]) : 90;
const named = args.filter((a) => !a.startsWith('--'));

const client = {
  // bulk requests are heavy for Lichess → space them out generously; on 429
  // wait 10 min (twice at most) before giving up – progress is saved anyway.
  // Optional: LICHESS_TOKEN (personal token, no scopes needed).
  lichess: createClient({ minIntervalMs: intervalS * 1000, rateLimitWaitMs: 600_000, maxAttempts: 3, authToken: process.env.LICHESS_TOKEN }),
  chesscom: createClient({ minIntervalMs: 250, rateLimitWaitMs: 10_000 }),
};
const platforms = named.length ? named : ['lichess', 'chesscom'];
let stoppedEarly = null;

for (const platform of platforms) {
  const file = path.join('data', 'raw', `${platform}.jsonl`);
  if (!fs.existsSync(file)) {
    console.error(`${platform}: no ${file}, skipping`);
    continue;
  }
  const records = fs.readFileSync(file, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
  if (force) records.forEach((r) => delete r.linkCheckedAt);
  const todoCount = records.filter((r) => !r.linkCheckedAt).length;
  const batches = Math.ceil(todoCount / 300);
  console.error(`${platform}: checking ${todoCount} of ${records.length} players…` +
    (todoCount ? ` (≤${batches} Lichess requests, ~${Math.ceil((batches * intervalS) / 60)} min)` : ''));

  // save after every batch; temp file first so an interruption never corrupts the data
  const save = () => {
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, records.map((r) => JSON.stringify(r)).join('\n') + '\n');
    fs.renameSync(tmp, file);
  };
  const onSigint = () => {
    save();
    console.error(`\n${platform}: stopped – progress saved. Run \`npm run link\` again to continue.`);
    process.exit(130);
  };
  process.on('SIGINT', onSigint);

  let result;
  try {
    result = await linkRecords(platform, records, client, { save });
  } catch (err) {
    if (err.code !== 'rate_limited') throw err;
    stoppedEarly = err;
  } finally {
    save();
    process.off('SIGINT', onSigint);
  }
  if (stoppedEarly) {
    const left = records.filter((r) => !r.linkCheckedAt).length;
    console.error(`\n${platform}: stopped – ${stoppedEarly.message}`);
    console.error(`progress saved, ${left} players still to check. Re-run \`npm run link\` later.`);
    process.exit(2);
  }
  const { checked, linked, pending } = result;

  const total = records.filter((r) => r.linked?.status === 'confirmed').length;
  console.error(
    `${platform}: ${checked} checked, ${linked} newly linked – ${total}/${records.length} ` +
      `(${((100 * total) / records.length).toFixed(1)}%) have a confirmed account on the other site`,
  );
  if (pending > 0) console.error(`${platform}: ${pending} players could not be checked (rate limit?) – run again later`);
}
