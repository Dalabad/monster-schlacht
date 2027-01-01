import { silence } from './heartbeat.js';
import { ASK, lineWatch } from './lineWatch.js';

/* link through the own server, with the same calls as the claude.ai room */
export function serverLink() {
  const hex = (n) =>
    Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
  return {
    direct: true,
    join: (name, role, keep) =>
      new Promise((ok, no) => {
        const id = keep?.id || hex(8),
          key = keep?.key || hex(16),
          others = new Map(),
          prune = silence(others),
          mine = {},
          at = new URL('room', location.href);
        at.protocol = at.protocol === 'https:' ? 'wss:' : 'ws:';
        at.hash = '';
        at.search = new URLSearchParams({ code: name, role, id, key });
        const clock = () => Math.round(performance.now()),
          watch = lineWatch(clock());
        let ws,
          open = false,
          left = false,
          refused = false,
          retry = 0;
        const post = () => {
          if (ws?.readyState === 1 && ws.bufferedAmount < 20000) ws.send(JSON.stringify(mine));
        };
        const room = {
          self: { id, key },
          state: () => (others.size ? 'linked' : 'missing'),
          presence: async (o) => {
            for (const k in o)
              if (o[k] === null) delete mine[k];
              else mine[k] = o[k];
            post();
          },
          peers: () => {
            prune((k) => others.delete(k));
            return [
              { peer: id, sameTab: true, presence: mine },
              ...[...others].map(([k, q]) => ({ peer: k, sameTab: false, presence: q.presence })),
            ];
          },
          onPeers: () => () => {},
          leave: async () => {
            left = true;
            clearInterval(asking);
            clearTimeout(retry);
            ws?.close();
          },
          health: () => watch.report(clock()),
        };
        const link = () => {
          if (left) return;
          clearTimeout(retry);
          if (ws) {
            /* whatever the old connection still does must not count any more. The server keeps the place, because the new one brings the same id and key. */
            ws.onopen = ws.onmessage = ws.onclose = null;
            ws.close();
            watch.renew(clock());
          }
          ws = new WebSocket(at);
          ws.onopen = () => {
            if (Object.keys(mine).length) post();
            if (!open)
              setTimeout(() => {
                if (!open && ws.readyState === 1) {
                  open = true;
                  ok(room);
                }
              }, 150);
          };
          ws.onmessage = (e) => {
            let m;
            try {
              m = JSON.parse(e.data);
            } catch (x) {
              return;
            }
            watch.hear(clock(), m?.t === 'pong' && typeof m.n === 'number' ? m.n : undefined);
            if (
              m?.t === 'p' &&
              typeof m.from === 'string' &&
              m.p &&
              typeof m.p === 'object' &&
              !Array.isArray(m.p)
            )
              others.set(m.from, { presence: m.p, at: Date.now() });
            else if (m?.t === 'gone') others.delete(m.from);
          };
          ws.onclose = (e) => {
            if (left) return;
            if (!open) {
              left = true;
              clearInterval(asking);
              no(Error(e.reason || 'offline'));
              return;
            }
            refused = e.code >= 4000;
            if (!refused) retry = setTimeout(link, 1200); /* a short break is repaired by itself */
          };
        };
        const asking = setInterval(() => {
          if (!open || refused) return;
          if (watch.dead(clock())) link();
          else if (ws.readyState === 1) ws.send('ping:' + clock());
        }, ASK);
        link();
      }),
  };
}
