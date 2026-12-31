export let G = null,
  me = null;

export let now = 0;

export let frameMs = 0;

export function setG(value) {
  return (G = value);
}

export function setMe(value) {
  return (me = value);
}

export function setNow(value) {
  return (now = value);
}

export function setFrameMs(value) {
  return (frameMs = value);
}
