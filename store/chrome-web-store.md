# Chrome Web Store – listing and privacy answers

Text to paste into the Developer Dashboard. Not part of the extension package.

## Store listing

**Name:** Chess Improvement Indicator

**Summary** (manifest `description`, max 132 characters – currently 131):
> Shows an improvement indicator on Lichess and Chess.com profiles: rating vs. games played, compared with thousands of real players.

**Category:** pick the closest one in the dashboard (e.g. Entertainment / Games).

**Language:** English

**Detailed description:**

```
See at a glance how fast a chess player is improving.

Chess Improvement Indicator adds a small badge next to the username on Lichess and Chess.com player profiles. The number compares the player's rating and number of games with thousands of real players on the same site:

• 1.00x – typical (the median player)
• above 1.00x – a higher rating for their experience, or fewer games needed to reach it (2.00x is roughly the top 15–20%)
• below 1.00x – a lower rating for their experience, or many more games than usual at that rating (0.50x is roughly the bottom 15–20%)

Click the badge to see the details for bullet, blitz, rapid and classical.

HOW IT WORKS
• Experience counts games in the time control plus a share of games in the other time controls (e.g. blitz games count towards rapid). The shares are fitted on thousands of real players.
• Two comparisons are combined: how rare the player's rating is compared with players who have the same experience, and how many games players at that rating usually have compared with this player.
• Harder Elo at the top counts for more, because fewer players get there. Tens of thousands of games without climbing lower the number.
• Lichess and Chess.com are measured separately – ratings from the two sites are never mixed – and calibrated so that 1.00x means the same on both.
• If a Lichess profile links to the player's Chess.com account, games from both sites are counted.
• Colours follow familiar move-quality colours, from red (well below typical) to teal (exceptional).

PRIVACY
No account, no tracking, no ads, no server. The extension only reads public player statistics from the official Lichess and Chess.com public APIs (or, if the Chess.com API fails for a player, from the data the Chess.com profile page itself loads); results are cached on your device for about 10 minutes. Full policy: https://mezaip.github.io/chess-improvement-indicator/privacy

OPEN SOURCE
https://github.com/MeZaip/chess-improvement-indicator

Not affiliated with, endorsed by or sponsored by Lichess or Chess.com.
```

## Images

| Asset | Size | File |
|---|---|---|
| Store icon | 128×128 | `icons/icon-128.png` (also in the package) |
| Small promo tile (required) | 440×280 | `store/images/promo-small-440x280.png` |
| Screenshots (1–5, at least 1) | 1280×800, full bleed | `store/images/screenshot-*.png` |

## Privacy policy URL

https://mezaip.github.io/chess-improvement-indicator/privacy

(Enable GitHub Pages first: repository Settings → Pages → Deploy from a
branch → `main`, folder `/docs`.)

## Single purpose

> Shows an improvement indicator on Lichess and Chess.com player profiles:
> how far the player has climbed compared with a typical player with the same
> amount of experience, computed from the sites' public player statistics.

## Permission justifications

**storage**
> Caches computed results locally for about 10 minutes so the same public
> data is not requested again on every page view. Expired entries are deleted
> automatically; nothing leaves the device.

**Host permission: https://lichess.org/\***
> Needed to show the indicator on Lichess profile pages and to read public
> player statistics from the Lichess public API (lichess.org/api/user).

**Host permission: https://api.chess.com/\***
> Needed to read public player statistics from the Chess.com Published-Data
> API (api.chess.com/pub/player/…/stats).

**Content script on https://www.chess.com/\***
> Needed to show the indicator next to the username on Chess.com profile
> pages. Matches all chess.com pages because the site navigates between pages
> without reloading; the script only acts on /member/… profile pages.

**Remote code**
> No. All code is included in the package; no remote scripts, eval or
> WebAssembly.

## Data usage

The extension has no backend and sends nothing to the developer. It reads the
username from the address of the profile page being viewed and sends it to
the Lichess / Chess.com public APIs (including the other site, to find the
same player's account there).

Suggested answers. The developer has to confirm these: the categories are
defined by Google, and this is not legal advice.

- Data categories: **Website content** (the username of the viewed profile,
  read from the page address and sent to the sites' public APIs). Leave all
  other categories (personally identifiable information, health, financial,
  authentication, personal communications, location, web history, user
  activity) unchecked.
- Certify all three statements:
  - I do not sell or transfer user data to third parties, outside of the
    approved use cases.
  - I do not use or transfer user data for purposes that are unrelated to my
    item's single purpose.
  - I do not use or transfer user data to determine creditworthiness or for
    lending purposes.
