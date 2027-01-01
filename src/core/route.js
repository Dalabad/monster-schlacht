/* The addresses of the game, the part behind the #. GitHub Pages only knows the one page, so everything else has to stand there. */
const LEVELS = ['easy', 'normal', 'hard'],
  PAGES = ['guide', 'unlocks', 'settings', 'stats', 'leaderboard'];

/* → { at: 'menu' }, { at: 'page', page, level }, { at: 'play', mode } or { at: 'online', code }. The end screen, 'result', cannot be opened again once it is gone. An address that nobody knows is the menu. */
export function readRoute(hash) {
  const old = /^#join-([a-z]{4})$/i.exec(hash); // invite links from before the other screens had addresses
  if (old) return { at: 'online', code: old[1].toUpperCase() };
  const [a, b = ''] = hash.replace(/^#\/?/, '').toLowerCase().split('/');
  if (PAGES.includes(a))
    return { at: 'page', page: a, level: a === 'leaderboard' && LEVELS.includes(b) ? b : 'all' };
  if (a === 'play' && b === 'solo') return { at: 'play', mode: 'solo' };
  if (a === 'play' && b === 'computer') return { at: 'play', mode: 'bot' };
  if (a === 'online') return { at: 'online', code: /^[a-z]{4}$/.test(b) ? b.toUpperCase() : '' };
  return { at: a === 'result' ? 'result' : 'menu' };
}

export const lobbyRoute = (code) => '#/online' + (code ? '/' + code : '');
