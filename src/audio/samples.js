// Recorded sounds, all CC0 (free for any use): Kenney (kenney.nl), and for the weapons (w_...) from opengameart.org:
// rubberduck, artisticdude, BMacZero and the pack Medieval sound effects. The bond (w_burn, w_touch) is a frying pan by bretbernhoft,
// a fireplace by AntumDeluge, steam by bart and a spell by rubberduck.
const files = import.meta.glob('../assets/sounds/*.mp3', { eager: true, query: '?url', import: 'default' });

/** Addresses of all variants of each sound: { hit: [url, url], ... } */
export const SAMPLES = {};
for (const [path, url] of Object.entries(files)) {
  const [, name] = /([^/]+)-\d+\.mp3$/.exec(path);
  (SAMPLES[name] ||= []).push(url);
}
