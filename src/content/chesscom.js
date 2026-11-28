// www.chess.com/member/<username>
CII.run({
  platform: 'chesscom',
  getUsername(loc) {
    const m = loc.pathname.match(/^\/member\/([A-Za-z0-9_-]{3,25})(?:\/|$)/);
    return m ? m[1] : null;
  },
  // chess.com markup changes often; if none matches, the badge floats.
  // Checked Nov 2026: the row with title · username · flag. Not the username
  // element itself – it (and its parent) have overflow: hidden.
  anchorSelectors: [
    '.profile-header-user-info .profile-card-user-block',
    '.profile-header-user-info',
  ],
  // The public API can lag hours behind, the profile page doesn't: read the
  // ratings from the rating cards (links /member/<user>/stats/<time class>,
  // language-independent). Checked Nov 2026.
  async getPageRatings(username) {
    await CII.waitForAny(['a.overview-stats-item-component'], 3000);
    const out = {};
    for (const a of document.querySelectorAll('a.overview-stats-item-component')) {
      const parts = new URL(a.getAttribute('href') ?? '', location.origin).pathname.split('/').filter(Boolean);
      if (parts[0] !== 'member' || parts[1]?.toLowerCase() !== username.toLowerCase() || parts[2] !== 'stats') continue;
      const tc = parts[3];
      const rating = Number.parseInt(a.querySelector('.overview-stats-item-rating')?.textContent.trim() ?? '', 10);
      if (['bullet', 'blitz', 'rapid'].includes(tc) && Number.isInteger(rating)) out[tc] = rating;
    }
    return Object.keys(out).length ? out : null;
  },
  // Fallback only when api.chess.com/pub/.../stats is broken for this player:
  // the same-origin data the profile page itself loads. No cookies are sent.
  // Undocumented, so any surprise → null (the badge then shows the error).
  // Checked Nov 2026: keys bullet / lightning (= blitz) / rapid.
  async getFallbackStats(username) {
    const res = await fetch(`${location.origin}/callback/member/stats/${encodeURIComponent(username.toLowerCase())}`, { credentials: 'omit' });
    if (!res.ok) return null;
    const data = await res.json();
    const KEYS = { bullet: 'bullet', lightning: 'blitz', rapid: 'rapid' };
    const out = {};
    for (const s of Array.isArray(data?.stats) ? data.stats : []) {
      const tc = KEYS[s?.key];
      const st = s?.stats;
      if (!tc || !st) continue;
      const games = [st.total_win_count, st.total_loss_count, st.total_draw_count].every(Number.isInteger)
        ? st.total_win_count + st.total_loss_count + st.total_draw_count
        : st.total_game_count;
      if (Number.isInteger(st.rating) && Number.isInteger(games) && games > 0) out[tc] = { rating: st.rating, games };
    }
    return Object.keys(out).length ? out : null;
  },
});
