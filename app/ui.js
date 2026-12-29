// Small building blocks for the screen. The look follows ideas from apple-design-skill (MIT, Peilin Wu); the code is OpenLumens's own.
export const calm = matchMedia('(prefers-reduced-motion: reduce)');
const ON = ['onclick','onchange','oninput','ondblclick','onblur','onkeydown','onpointerdown','ondragstart','ontoggle'];
export const SPRING = 'cubic-bezier(.32,.72,0,1)';

const P = {
  folder: '<path d="M3 7.5a2 2 0 0 1 2-2h4l2 2.2h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', save: '<path d="M12 4v10m-4-4 4 4 4-4M5 17v1.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V17"/>',
  undo: '<path d="M8.5 5 4.5 9l4 4M5 9h9a5 5 0 0 1 0 10h-3"/>', redo: '<path d="m15.5 5 4 4-4 4M19 9h-9a5 5 0 0 0 0 10h3"/>', help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.7 9.6a2.4 2.4 0 1 1 3.5 2.2c-.8.4-1.2.9-1.2 1.7M12 16.4v.1"/>',
  grid: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M4 9.5h16M4 14.5h16M9.5 4v16M14.5 4v16"/>', moon: '<path d="M19.5 14.2A8 8 0 0 1 9.8 4.5a8 8 0 1 0 9.7 9.7z"/>', phone: '<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>',
  beam: '<path d="M3 9.5h6v5H3zM9 10l12-5v14L9 14"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>', expand: '<path d="M14.5 4H20v5.5M9.5 20H4v-5.5M20 4l-6 6M4 20l6-6"/>',
  layouts: '<rect x="3.5" y="4" width="8" height="9" rx="1.8"/><rect x="14" y="4" width="6.5" height="5" rx="1.8"/><rect x="3.5" y="15.5" width="8" height="4.5" rx="1.8"/><rect x="14" y="11.5" width="6.5" height="8.5" rx="1.8"/>',
  quad: '<path d="m4 6 16-1.5-1.5 14L5.5 17z"/>', tri: '<path d="M12 4.5 20.5 19h-17z"/>', circle: '<circle cx="12" cy="12" r="8"/>', poly: '<path d="m4 10 7-6 9 5-3 10-10-1z"/>', mask: '<rect x="4" y="5" width="16" height="14" rx="2.5"/><path d="m5 18 14-12"/>',
  photo: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><circle cx="9" cy="10" r="1.5"/><path d="m4 17 5-4 3.5 2.5L16 12l4.5 4"/>', text: '<path d="M5 7V5.5h14V7M12 5.5v13M9.5 18.5h5"/>', camera: '<rect x="3" y="7" width="12.5" height="10.5" rx="2.5"/><path d="m15.5 11 5.5-3v8.5l-5.5-3"/>', app: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M3.5 9h17M6.5 7h.1M9 7h.1"/>',
  lock: '<rect x="6" y="11" width="12" height="8.5" rx="2.2"/><path d="M8.5 11V8.5a3.5 3.5 0 0 1 7 0V11"/>', unlock: '<rect x="6" y="11" width="12" height="8.5" rx="2.2"/><path d="M8.5 11V8a3.5 3.5 0 0 1 6.8-1.2"/>', eye: '<path d="M2.5 12S6 6 12 6s9.5 6 9.5 6S18 18 12 18s-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.6"/>', noeye: '<path d="M4 4.5 20 20M9.5 6.4A9 9 0 0 1 12 6c6 0 9.5 6 9.5 6a17 17 0 0 1-3 3.5M6.2 8.2A16 16 0 0 0 2.5 12S6 18 12 18a9 9 0 0 0 3.5-.7"/>',
  up: '<path d="m6.5 14.5 5.5-5.5 5.5 5.5"/>', down: '<path d="m6.5 9.5 5.5 5.5 5.5-5.5"/>', trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.2 10.5v5.5M13.8 10.5v5.5"/>', copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M15.5 5.5a1.5 1.5 0 0 0-1.5-1H6.5a2 2 0 0 0-2 2V14a1.5 1.5 0 0 0 1 1.5"/>',
  turn: '<path d="M19 12a7 7 0 1 1-2.2-5.1M17.5 3.5v4h-4"/>', fliph: '<path d="M12 4v16M9 7.5 3.5 17H9zM15 7.5l5.5 9.5H15z"/>', flipv: '<path d="M4 12h16M7.5 9 17 3.5V9zM7.5 15l9.5 5.5V15z"/>', fit: '<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', play: '<path d="M8 5.5v13l10.5-6.5z"/>', pause: '<path d="M8.5 5.5v13M15.5 5.5v13"/>', back: '<path d="M18 6v12l-8-6zM6.5 6v12"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3.5v2.7M12 17.8v2.7M3.5 12h2.7M17.8 12h2.7M6 6l1.9 1.9M16.1 16.1 18 18M18 6l-1.9 1.9M7.9 16.1 6 18"/>', check: '<path d="m5.5 12.5 4.5 4.5 9-10"/>', mic: '<rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/>', sound: '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>', close: '<path d="m6.5 6.5 11 11M17.5 6.5l-11 11"/>', scene: '<path d="M4 8.5 19 5l.8 3.2L4.8 11.7zM5 12h15v7.5H5z"/>',
};
export const icon = n => { const t = document.createElement('template'); t.innerHTML = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`; return t.content.firstChild; };

export function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v == null) continue; else if (k === 'style') e.style.cssText = v; else if (k === 'key') e.dataset.key = v; else if (k in e && k !== 'list') e[k] = v; else e.setAttribute(k, v);
  e.append(...kids.flat(Infinity).filter(x => x != null && x !== false)); return e;
}
// Updates what is on screen instead of rebuilding it, so switches can glide and the keyboard focus stays put.
function patch(a, b) {
  if (a.nodeName !== b.nodeName || a.dataset?.key !== b.dataset?.key) return b;
  if (a.nodeType !== 1) { if (a.data !== b.data) a.data = b.data; return a; }
  const skip = n => n === 'open' || n === 'data-done' || (a.nodeName === 'CANVAS' && (n === 'width' || n === 'height'));
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && !skip(name)) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (!skip(name) && a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const k of ON) if (a[k] !== b[k]) a[k] = b[k];
  if ('disabled' in a) a.disabled = b.disabled;
  if (a.nodeName === 'svg') { if (a.innerHTML !== b.innerHTML) a.innerHTML = b.innerHTML; return a; }
  if (a.nodeName !== 'CANVAS') sync(a, [...b.childNodes]);
  if ('value' in a && a.nodeName !== 'BUTTON' && a.value !== b.value && a !== document.activeElement) a.value = b.value;
  return a;
}
export function sync(el, kids, glide = false) {
  kids = kids.flat(Infinity).filter(x => x != null && x !== false).map(k => typeof k === 'string' ? document.createTextNode(k) : k);
  const old = [...el.childNodes], keyed = new Map(old.filter(n => n.dataset?.key).map(n => [n.dataset.key, n])), loose = old.filter(n => !n.dataset?.key);
  const was = glide && !calm.matches ? new Map(old.filter(n => n.getBoundingClientRect).map(n => [n, n.getBoundingClientRect()])) : null;
  const out = kids.map(k => { const key = k.dataset?.key, o = key ? keyed.get(key) : loose.shift(); if (key) keyed.delete(key); return o ? patch(o, k) : k; });
  for (const n of old) if (!out.includes(n)) n.remove();
  out.forEach((n, i) => { if (el.childNodes[i] !== n) el.insertBefore(n, el.childNodes[i] || null); });
  if (was && old.length) for (const n of out) {
    const a = was.get(n), b = n.getBoundingClientRect?.(); if (!b) continue;
    if (!a) n.animate([{ opacity: 0, scale: .9 }, { opacity: 1, scale: 1 }], { duration: 320, easing: SPRING });
    else if (Math.abs(a.left-b.left)+Math.abs(a.top-b.top) > 2) n.animate([{ translate: `${a.left-b.left}px ${a.top-b.top}px` }, { translate: '0 0' }], { duration: 340, easing: SPRING });
  }
}

export const btn = (text, f, o = {}) => { const { icon: i, hide, ...r } = o; return h('button', { type: 'button', onclick: f, ...(hide ? { ariaLabel: text, title: r.title || text } : {}), key: text, ...r }, i && icon(i), !hide && h('span', {}, text)); };
export function slider(name, { value, min, max, step, fmt, def, set, done }) {
  const pct = v => (v-min)/(max-min)*100;
  const move = (i, v) => { i.style.setProperty('--p', pct(v)); i.closest('.f').querySelector('output').textContent = fmt(v); set(v); };
  const reset = e => { if (def == null) return; const i = e.currentTarget.closest('.f').querySelector('input'); i.value = def; move(i, def); done(); };
  return h('label', { className: 'f', key: 's-' + name }, h('span', { ondblclick: reset, title: def != null ? 'Double-click to reset' : '' }, name),
    h('input', { type: 'range', min, max, step, value, ariaLabel: name, style: `--p:${pct(value)}`, oninput: e => move(e.currentTarget, +e.currentTarget.value), onchange: () => done(), ondblclick: reset }), h('output', {}, String(fmt(value))));
}
export const toggle = (name, on, flip) => h('div', { className: 'check', key: 't-' + name }, h('span', {}, name), h('button', { type: 'button', className: 'switch', role: 'switch', ariaChecked: String(!!on), ariaLabel: name, onclick: flip }));
export function segments(name, now, opts, pick, { bare } = {}) {
  const n = Math.max(0, opts.findIndex(o => o[0] === now));
  const s = h('div', { className: 'seg', role: 'radiogroup', ariaLabel: name, style: `--n:${opts.length};--i:${n}` }, opts.map(([v, t]) => h('button', { type: 'button', role: 'radio', ariaChecked: String(v === now), onclick: () => pick(v), key: v }, t)));
  return bare ? s : h('div', { className: 'stack', key: 'g-' + name }, h('span', {}, name), s);
}
export const menu = (name, now, opts, pick) => h('label', { className: 'f wide', key: 'm-' + name }, h('span', {}, name), h('span', { className: 'menu' }, h('select', { ariaLabel: name, onchange: e => pick(e.currentTarget.value) }, opts.map(([v, t]) => { const o = h('option', { value: v }, t); if (v === now) o.setAttribute('selected', ''); return o; }))));
export const swatch = (name, value, set, done) => h('label', { className: 'f wide', key: 'c-' + name }, h('span', {}, name), h('input', { type: 'color', value, ariaLabel: name, oninput: e => set(e.currentTarget.value), onchange: () => done() }));

const opened = new Set(['Words','Video','Picture','Effect','Fit the object','Projector','Mask']);
export const part = (name, ...kids) => h('details', { key: 'd-' + name, open: opened.has(name), ontoggle: e => opened[e.currentTarget.open ? 'add' : 'delete'](name) }, h('summary', {}, name), h('div', { className: 'in' }, kids));

let timer;
export function toast(text, { ms = 4500, action } = {}) {
  const e = document.getElementById('toast'); e.replaceChildren(h('span', {}, text), ...(action ? [btn(action[0], () => { e.classList.remove('show'); action[1](); })] : []));
  e.classList.add('show'); clearTimeout(timer); timer = setTimeout(() => e.classList.remove('show'), ms);
}
export function sheet(title, kids, { wide, onclose } = {}) {
  const d = document.getElementById('sheetbox'); d.className = wide ? 'wide' : ''; d.setAttribute('aria-label', title);
  d.replaceChildren(h('header', {}, h('h1', {}, title), btn('Close', () => d.close(), { icon: 'close', hide: true, className: 'round' })), h('div', { className: 'body' }, kids));
  d.onclose = () => onclose?.(); d.onclick = e => { if (e.target === d) d.close(); }; if (!d.open) { d.tabIndex = -1; d.showModal(); d.focus(); } return d;
}
