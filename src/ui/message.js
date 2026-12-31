import { $ } from '../core/dom.js';

export let msgT = 0;

export function say(t) {
  $('msg').textContent = t;
  $('msg').hidden = false;
  msgT = 3.6;
}

export function setMsgT(value) {
  return (msgT = value);
}
