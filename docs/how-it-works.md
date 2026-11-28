---
title: How ii is calculated – Chess Improvement Indicator
---

# How ii is calculated

**ii** compares a player's rating and number of games with thousands of real
players on the same site: how rare the rating is for their experience, and how
many games players at that rating usually need.

- **1.00x** – typical (the median player)
- **above 1.00x** – a higher rating for their experience, or fewer games
  needed to reach it (2.00x is roughly the top 15–20%)
- **below 1.00x** – a lower rating for their experience, or many more games
  than usual at that rating (0.50x is roughly the bottom 15–20%)

## Experience

Experience is the number of rated games in the time control, plus a share of
the games played in the other time controls. On Lichess, for example, blitz
and bullet games count fully towards rapid; on Chess.com, 20% of blitz games
count towards bullet. The shares were measured on thousands of real players
and are shown in the details panel ("counted: …").

If a Lichess profile links to the player's Chess.com account (in the profile
links or bio), the games from both sites are counted.

## Typical rating

"Typical" is the **median rating of players with the same experience** on
that site, measured on a random sample of a few thousand players per site.
Lichess and Chess.com are measured separately – ratings from the two sites
are never compared or mixed. Hover a value in the panel to see the typical
rating it was compared with.

## From rating and games to ii

**ii** combines two complementary comparisons on the same site:

1. **Rating for your experience** – how rare your rating is (`t(r) = −ln P(rating ≥ r)`)
   compared to the typical rating of players with the same number of effective games.
2. **Games for your rating** – how many effective games players at your rating
   typically have, compared to how many you have played (damped so ordinary
   differences don't swing the number wildly).

The two ratios are combined via their geometric mean and calibrated so the
median player on each site and time control sits at **1.00x**:

- Harder Elo at the top naturally counts for more because far fewer players
  reach it.
- Playing tens of thousands of games without climbing lowers **ii** clearly,
  because other players at that rating needed far fewer games.
- Ordinary rating swings (±150 Elo) still move the number gently.

Hover a value in the panel to see both the typical games for your rating and
the typical rating for your experience.

The number on the badge combines the time controls, weighted by the time
spent in each (a rapid game weighs more than a bullet game).

## Colours

| ii | |
|---|---|
| below 0.4x | well below typical |
| 0.4 – 0.7x | below typical |
| 0.7 – 0.9x | a bit below typical |
| 0.9 – 1.15x | typical |
| 1.15 – 1.4x | a bit above typical |
| 1.4 – 2x | above typical |
| 2 – 3x | well above typical |
| 3x and more | exceptional |

## When there is no number, or a "~"

- **n/a** – fewer than 30 rated games in that time control on this site (10
  if a linked account on the other site exists), or the site still marks the
  rating as provisional.
- **~** – an estimate: the rating is rarer, or the player has more games,
  than anyone in the sample, so the model is extended beyond its data.

## Good to know

- ii measures **progress for the experience so far**. A player who reached
  2800 long ago and has since played 50 000 more games will show a lower ii
  than a player who reached 2000 in 500 games.
- Chess.com publishes player statistics with a delay of up to several hours,
  so a rating change may take a while to show. Lichess is updated
  immediately; results are cached for 10 minutes (use *refresh* in the
  panel).
- If the Chess.com public API cannot return a player's statistics (it
  happens for a few accounts), the extension uses the same public numbers
  that the Chess.com profile page itself loads; the panel says so.
- The model and its data are open source:
  <https://github.com/MeZaip/chess-improvement-indicator>

[Privacy policy](privacy.md)
