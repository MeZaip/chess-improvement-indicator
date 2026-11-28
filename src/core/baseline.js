// The model behind ii. Parameters per platform × time class are fitted by
// tools/fit.js on a RANDOM sample of players and live in baselineParams.js:
//
//   transfer    weights of games in other time classes (see effort.js)
//   curve       [effectiveGames, typicalRating] – median rating of players
//               with that much experience (non-decreasing)
//   gamesCurve  { a, b } – typical effective games of players at rating r:
//               ln G_typ(r) = a + b · √t(r)
//   scale       normalisation constant so the population median ii is 1.00x
//   start       start level: rating of weak beginners (p10 at minimal experience),
//               used only for the belowStart note
//   difficulty  [rating, t] with t(r) = −ln P(rating ≥ r) in the population:
//               how rare a rating is.
//   reliableMax above this rating the difficulty scale is extrapolated
//
// ii combines BOTH directions symmetrically for a player with rating r and E
// effective games:
//
//   I_rating = t(r) / t(T(E))                          rating difficulty vs. peers with E games
//   I_effort = ((G_typ(r) + G0) / (E + G0))^EFFORT_EXP games needed at rating r vs. your E games
//   ii       = √(I_rating · I_effort) / scale
//
// Properties:
//   - Population median is 1.00x with consistent quantiles across Lichess and chess.com.
//   - Smooth & continuous everywhere, strictly increasing in r and decreasing in E.
//   - Penalises high-volume stagnation (e.g. 100k games stuck at 1100) via I_effort,
//     while preventing fresh low-rated accounts from getting inflated values via I_rating.
//   - Gentle on ordinary ±150 Elo fluctuations; harder Elo at the top naturally weighs more.

import { BASELINES, BASELINE_VERSION, FIT_META } from './baselineParams.js';

export { BASELINES, BASELINE_VERSION, FIT_META };

export const GAMES_PRIOR = 150;
export const EFFORT_EXP = 0.6;
const MIN_DIFFICULTY = 1e-4;

export function getBaseline(platform, timeClass) {
  return BASELINES[platform]?.[timeClass] ?? null;
}

/** Piecewise-linear interpolation through [x, y] knots, linear extrapolation at both ends. */
function interp(knots, x) {
  const n = knots.length;
  if (n === 1) return knots[0][1];
  let i = 1;
  if (x >= knots[n - 1][0]) i = n - 1;
  else if (x > knots[0][0]) while (knots[i][0] < x) i++;
  const [x1, y1] = knots[i - 1];
  const [x2, y2] = knots[i];
  return x2 === x1 ? y1 : y1 + ((x - x1) / (x2 - x1)) * (y2 - y1);
}

/**
 * Rating gained per e-fold of games over the upper half of the curve
 * (least squares on [ln games, rating]); used to continue the curve past
 * the most experienced players in the sample instead of freezing it there.
 * Never negative.
 */
function upperSlope(curve) {
  const pts = curve.slice(Math.floor(curve.length / 2)).map(([g, r]) => [Math.log(g), r]);
  if (pts.length < 2) return 0;
  const mx = pts.reduce((a, [x]) => a + x, 0) / pts.length;
  const my = pts.reduce((a, [, y]) => a + y, 0) / pts.length;
  let sxy = 0, sxx = 0;
  for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; }
  return sxx > 0 ? Math.max(sxy / sxx, 0) : 0;
}

/**
 * Median rating of players with `games` effective games: interpolated in
 * log-games inside the data; below it clamped to the first point; above it
 * the upper trend is continued (flagged as beyondExperience by improvement()).
 */
export function typicalRating({ curve }, games) {
  if (games <= curve[0][0]) return curve[0][1];
  const [gLast, rLast] = curve[curve.length - 1];
  if (games >= gLast) return rLast + upperSlope(curve) * Math.log(games / gLast);
  return interp(curve.map(([g, r]) => [Math.log(g), r]), Math.log(games));
}

/** Difficulty t(r) = −ln P(rating ≥ r), floored to stay strictly positive. */
export function difficulty({ difficulty: knots }, rating) {
  return Math.max(interp(knots, rating), MIN_DIFFICULTY);
}

/** Typical effective games of players at `rating`: exp(a + b · √t(r)). */
export function typicalGames(baseline, rating) {
  const { a, b } = baseline.gamesCurve;
  return Math.exp(a + b * Math.sqrt(difficulty(baseline, rating)));
}

/** Expected score against an opponent rated `opp` (Elo formula). */
export function expectedScore(rating, opp) {
  return 1 / (1 + 10 ** ((opp - rating) / 400));
}

/** Unscaled hybrid score (before dividing by baseline.scale). */
export function rawImprovement(baseline, rating, games) {
  const T = typicalRating(baseline, games);
  const tR = difficulty(baseline, rating);
  const tT = difficulty(baseline, T);
  const gTyp = typicalGames(baseline, rating);
  const iRating = tR / tT;
  const iEffort = ((gTyp + GAMES_PRIOR) / (games + GAMES_PRIOR)) ** EFFORT_EXP;
  return { raw: Math.sqrt(iRating * iEffort), typical: T, typicalGames: gTyp };
}

/**
 * @returns {{ii:number, typical:number, typicalGames:number, expectedScore:number,
 *            flags:{belowStart:boolean, extrapolated:boolean, beyondExperience:boolean}}}
 */
export function improvement(baseline, rating, games) {
  const { raw, typical: T, typicalGames: gTyp } = rawImprovement(baseline, rating, games);
  const scale = baseline.scale > 0 ? baseline.scale : 1;
  const lastCurveGames = baseline.curve[baseline.curve.length - 1][0];
  return {
    ii: Math.max(raw / scale, 0),
    typical: T,
    typicalGames: gTyp,
    expectedScore: expectedScore(rating, T),
    flags: {
      belowStart: rating < baseline.start,
      extrapolated: rating > baseline.reliableMax,
      beyondExperience: games > lastCurveGames,
    },
  };
}
