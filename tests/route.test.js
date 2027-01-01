import { expect, test } from 'vitest';
import { lobbyRoute, readRoute } from '../src/core/route.js';

test('every address leads to its screen', () => {
  for (const page of ['guide', 'unlocks', 'settings', 'stats', 'leaderboard'])
    expect(readRoute('#/' + page)).toEqual({ at: 'page', page, level: 'all' });
  expect(readRoute('#/leaderboard/hard').level).toBe('hard');
  expect(readRoute('#/play/solo')).toEqual({ at: 'play', mode: 'solo' });
  expect(readRoute('#/play/computer')).toEqual({ at: 'play', mode: 'bot' });
  expect(readRoute('#/online')).toEqual({ at: 'online', code: '' });
});

test('a lobby keeps its code, also during a run and in old links', () => {
  const lobby = { at: 'online', code: 'ABCD' };
  for (const hash of [lobbyRoute('ABCD'), '#/online/abcd', '#/online/ABCD/play', '#join-ABCD'])
    expect(readRoute(hash)).toEqual(lobby);
  expect(readRoute('#/online/<b>')).toEqual({ at: 'online', code: '' });
});

test('the end screen is not the menu', () => {
  expect(readRoute('#/result')).toEqual({ at: 'result' });
});

test('everything else is the menu', () => {
  for (const hash of ['', '#', '#/', '#/play', '#/constructor', '#join-AB'])
    expect(readRoute(hash)).toEqual({ at: 'menu' });
});
