import { silence } from './heartbeat.js';

/* Servers that help two browsers find each other. RELAY is for networks that block direct links (many mobile and guest networks):
   the free relays that PeerJS comes with no longer exist, so put the entry of an own TURN service here, for example
   { urls: ['turn:…:80', 'turn:…:443?transport=tcp'], username: '…', credential: '…' } */
const RELAY = [];

const ICE = {
  iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }, ...RELAY],
};

/* direct browser-to-browser link with the same calls as the claude.ai room */
export async function directLink() {
  if (!window.RTCPeerConnection) return null;
  const { Peer } = await import('peerjs'); // only loaded when a direct link is needed
  return {
    direct: true,
    join: (name, role) =>
      new Promise((ok, no) => {
        const hostId = 'monster-schlacht-' + name,
          peer = role === 'host' ? new Peer(hostId, { config: ICE }) : new Peer({ config: ICE }),
          others = new Map(),
          prune = silence(others);
        let mine = {},
          open = false,
          left = false,
          retry = 0,
          attempt = null,
          state = 'search';
        /* search: nothing found yet, missing: no game has this code, blocked: both sides found each other but the networks let no link through */
        const judge = (c) =>
          setTimeout(() => {
            if (!left && !c.open && !others.size && c.peerConnection?.remoteDescription) state = 'blocked';
          }, 11000);
        const add = (c) => {
          c.on('open', () => {
            others.set(c.peer, { c, presence: {}, at: Date.now() });
            c.send(mine);
          });
          c.on('data', (d) => {
            const o = others.get(c.peer);
            if (o && d && typeof d === 'object' && !Array.isArray(d)) {
              o.presence = d;
              o.at = Date.now();
            }
          });
          const gone = () => {
            if (others.get(c.peer)?.c === c) others.delete(c.peer);
          };
          c.on('close', gone);
          c.on('error', gone);
        };
        const call = () => {
          if (left || others.size || peer.destroyed || peer.disconnected) return;
          if (attempt) {
            if (Date.now() - attempt.at < 14000) return;
            attempt.c.close();
          }
          const c = peer.connect(hostId, { serialization: 'json', reliable: true });
          if (!c) return;
          attempt = { c, at: Date.now() };
          add(c);
          judge(c);
        };
        const room = {
          state: () => (others.size ? 'linked' : state),
          presence: async (o) => {
            for (const k in o)
              if (o[k] === null) delete mine[k];
              else mine[k] = o[k];
            for (const q of others.values())
              if (q.c.open && (q.c.dataChannel?.bufferedAmount || 0) < 20000) q.c.send(mine);
          },
          peers: () => {
            prune((k, q) => {
              q.c.close();
              others.delete(k);
            });
            return [
              { peer: peer.id, sameTab: true, presence: mine },
              ...[...others].map(([k, q]) => ({ peer: k, sameTab: false, presence: q.presence })),
            ];
          },
          onPeers: () => () => {},
          leave: async () => {
            left = true;
            clearInterval(retry);
            peer.destroy();
          },
        };
        const wait = setTimeout(() => {
          if (!open) {
            peer.destroy();
            no(Error('timeout'));
          }
        }, 12000);
        peer.on('open', () => {
          if (open) return;
          open = true;
          clearTimeout(wait);
          if (role !== 'host') {
            call();
            retry = setInterval(call, 2500);
          }
          ok(room);
        });
        peer.on('connection', (c) => {
          if (role === 'host' && others.size < 4) {
            add(c);
            judge(c);
          } else c.close();
        });
        peer.on('disconnected', () => {
          if (!left && !peer.destroyed)
            setTimeout(() => {
              if (!left && !peer.destroyed) peer.reconnect();
            }, 2000);
        });
        peer.on('error', (e) => {
          if (e.type === 'peer-unavailable') {
            state = 'missing';
            attempt = null;
          }
          if (!open) {
            clearTimeout(wait);
            peer.destroy();
            no(e);
          }
        });
      }),
  };
}
