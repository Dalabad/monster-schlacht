// Link for two to four players: every guest talks to the host, who passes on what the others need. On claude.ai it uses the page's live room (all players signed in).
// On any other website it links the browsers of the guests directly to the host's over WebRTC (no login), using PeerJS's public matchmaking server.
// On an own server (see server/) the messages go through that server, which works in every network.
// The host runs the battle and shares it 15 times a second.
// Everything received is treated as untrusted: numbers are clamped, ids are looked up.
/* A browser stops the game loop of a hidden tab and slows down its timers, but not those of a worker. So a worker tells when to repeat the last message, and a partner who looks at another window stays connected. */
export function steadyTimer(f, ms) {
  let w = null,
    t = 0;
  try {
    const u = URL.createObjectURL(
      new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' }),
    );
    w = new Worker(u);
    w.onmessage = f;
    w.onerror = () => {
      t ||= setInterval(f, ms);
    };
    URL.revokeObjectURL(u);
  } catch (e) {
    t = setInterval(f, ms);
  }
  return () => {
    w?.terminate();
    clearInterval(t);
  };
}

/* Who has been silent for 20 seconds is gone. After a break of this device itself (hidden tab, sleep) nobody was listening, so the time starts again. */
const SILENT = 20000;

export function silence(others) {
  let seen = Date.now();
  return (drop) => {
    const t = Date.now();
    if (t - seen > 3000) for (const q of others.values()) q.at = t;
    seen = t;
    for (const [k, q] of others) if (t - q.at > SILENT) drop(k, q);
  };
}
