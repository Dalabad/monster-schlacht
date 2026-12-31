import { $ } from '../core/dom.js';

export function nutToast(n) {
  const t = $('toast');
  if (!(n > 0)) return;
  t.innerHTML = `<i class="nut"></i>+${n} golden acorn${n > 1 ? 's' : ''} earned`;
  t.hidden = false;
  clearTimeout(t.t);
  t.t = setTimeout(() => {
    t.hidden = true;
  }, 5000);
}
