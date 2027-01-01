/* Watches the line to the server. A radio link can stop for many seconds while the browser still calls the connection open, and a new connection is then often faster than the old one.
   The server answers every ping. Partners are no measure, because one with a hidden tab is silent without any fault of the line. */
export const PATIENCE = 1500, // ms of silence until a new connection is tried
  MAX_PATIENCE = 6000, // a slow line gets more and more time, so that it is not cut again and again
  ASK = 500, // ms between two pings
  AWAY = 1000, // ms without a look at the clock: this device itself was busy, asleep or hidden, and news may still be waiting
  STEADY = 10000; // ms of good contact until the patience is short again

export function lineWatch(t) {
  let heard = t, // the last sign of life
    from = t, // the silence that counts for the patience starts here
    looked = t,
    since = t,
    patience = PATIENCE,
    answers = false, // an older server does not know pings
    gap = 0,
    delay = 0,
    again = 0;
  return {
    /* something came from the server. sent: when the answered ping left */
    hear(t, sent) {
      gap = Math.max(gap, t - heard);
      heard = from = t;
      if (sent === undefined) return;
      answers = true;
      delay = Math.max(delay, t - sent);
    },
    /* call this every ASK ms. True: the line is dead, connect again. */
    dead(t) {
      const away = t - looked > AWAY;
      looked = t;
      if (away) {
        heard = from = since = t;
        return false;
      }
      if (t - since > STEADY) patience = PATIENCE;
      if (!answers || t - from <= patience) return false;
      patience = Math.min(patience * 2, MAX_PATIENCE);
      since = t;
      return true;
    },
    /* a new connection has been started and gets its full time */
    renew(t) {
      again++;
      from = since = t;
    },
    /* for the game log: the worst values since the last call */
    report(t) {
      const r = { gap: Math.max(gap, t - heard), delay, again };
      gap = delay = again = 0;
      return r;
    },
  };
}
