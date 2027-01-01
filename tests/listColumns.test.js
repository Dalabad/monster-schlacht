import { expect, test } from 'vitest';
import { listColumns, listPlace } from '../src/ui/listColumns.js';

test('a list gets another column only when its rows do not fit', () => {
  expect(listColumns([9, 19, 12], 6, 17)).toEqual({ cols: [1, 2, 1], rows: 12 });
  expect(listColumns([9, 10, 12], 6, 17)).toEqual({ cols: [1, 1, 1], rows: 12 });
});

test('long lists use all columns before they scroll', () => {
  const fits = listColumns([30, 40, 30], 6, 17);
  expect(fits).toEqual({ cols: [2, 2, 2], rows: 20 });
  expect(listColumns([24, 40, 30], 7, 17).rows).toBeLessThanOrEqual(17);
});

test('a small window keeps one column for each list', () => {
  expect(listColumns([9, 19, 12], 1, 4)).toEqual({ cols: [1, 1, 1], rows: 19 });
  expect(listColumns([1, 1, 0], 3, 0)).toEqual({ cols: [1, 1, 1], rows: 1 });
});

test('a long list reads down each column, screen by screen', () => {
  expect(listPlace(0, 13, 2)).toEqual({ row: 1, col: 1 });
  expect(listPlace(12, 13, 2)).toEqual({ row: 13, col: 1 });
  expect(listPlace(13, 13, 2)).toEqual({ row: 1, col: 2 });
  expect(listPlace(26, 13, 2)).toEqual({ row: 14, col: 1 });
  expect(listPlace(5, 4, 1)).toEqual({ row: 6, col: 1 });
});
