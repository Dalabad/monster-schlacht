/* How lists of different lengths share the space next to each other. Every list starts with one column and gets another one when its rows no longer fit.
   lengths: entries of each list, room: columns that fit side by side, fit: rows that fit without scrolling.
   → cols: columns of each list, rows: rows of the longest column. More rows than fit means that the lists scroll. */
export function listColumns(lengths, room, fit) {
  const at = (rows) => lengths.map((n) => Math.max(1, Math.ceil(n / rows))),
    most = Math.max(room, lengths.length);
  let rows = Math.max(1, Math.floor(fit + 0.01));
  while (at(rows).reduce((a, b) => a + b, 0) > most) rows++;
  const cols = at(rows);
  return { cols, rows: Math.max(...lengths.map((n, i) => Math.ceil(n / cols[i]))) };
}

/* Where entry i of one long list stands when it reads down the first column, then down the next one.
   rows, cols: what fits without scrolling. Entries beyond that fill the next screen below in the same way. */
export function listPlace(i, rows, cols) {
  const screen = Math.floor(i / (rows * cols)),
    left = i % (rows * cols);
  return { row: screen * rows + (left % rows) + 1, col: Math.floor(left / rows) + 1 };
}
