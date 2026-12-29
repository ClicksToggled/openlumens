import * as G from './geom.js';
import { EFFECTS } from './effects.js';
import { Renderer, FX } from './render.js';
import * as M from './media.js';
import { h, btn, icon, slider, toggle, segments, menu, swatch, part, sync, sheet, toast, calm } from './ui.js';
import { LAYOUTS, preview } from './layouts.js';
import { makeRemote } from './remote.js';
import { hero } from './start.js';

const $ = id => document.getElementById(id), clone = o => JSON.parse(JSON.stringify(o)), uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const COLOURS = ['#4cc9f0','#ff8a5c','#8fd14f','#f472b6','#c4b5fd','#2dd4bf','#fde047','#fb7185'];
const NAMES = { quad: 'Rectangle', circle: 'Circle', poly: 'Free shape', mask: 'Mask' };
const look = (media, extra) => ({ on: true, media, opacity: 1, blend: 'normal', feather: 0, crop: [0,0,1,1], rot: 0, flipX: false, flipY: false, fit: 'stretch', bright: 1, contrast: 1, sat: 1, hue: 0, tint: '#ffffff', negative: false, fx: 'none', fxAmt: .5, scrollX: 0, scrollY: 0, pulse: 0, react: 'none', reactAmt: .6, invert: false, ...extra });
const words = (kind, name, extra) => ({ id: uid(), type: 'text', kind, name, text: '', font: 'Clean', bold: true, colour: '#ffffff', back: '#000000', clear: true, shape: 'wide', size: 1, glow: 0, scroll: 0, seconds: true, minutes: 5, ...extra });

function fresh() {
  const media = [{ id: 'test', type: 'test', name: 'Test card' }, words('text', 'Words', { id: 'words', text: 'Hello', glow: .6 }), ...EFFECTS.map(e => ({ id: 'fx-' + e.id, type: 'fx', fx: e.id, name: e.name, a: e.a, b: e.b, speed: e.speed, scale: e.scale }))];
  return { v: 1, w: 1280, h: 720, master: clone(G.IDENT), bright: 1, screen: '', guides: true, scenes: [], media, fadeSecs: 1, autoSecs: 0, ref: false, refOpacity: .7,
    surfaces: [{ id: uid(), type: 'quad', name: 'Rectangle 1', color: COLOURS[0], locked: false, pts: [[.25,.2],[.75,.2],[.75,.8],[.25,.8]], mesh: null, smooth: false, look: look('test') }] };
}
let S = fresh(), sel = null, lastSel = null, flash = null, hot = -1, grow = [], pt = -1, tool = '', draft = null, meshEdit = false, masterEdit = false, scene = '', grid = false, dark = false;
let rev = 1, undoStack = [], redoStack = [], last = '', view = { z: 1, x: 0, y: 0 }, out = null, fade = null, step = -1, shownAt = 0, dirtySave = 0, over = '';
const cur = () => S.surfaces.find(s => s.id === sel), mediaOf = id => S.media.find(m => m.id === id);
let mediaMap = new Map(); const remap = () => mediaMap = new Map(S.media.map(m => [m.id, m]));
let masterM = G.homography(S.master);
const touch = () => { rev++; masterM = G.homography(S.master) || masterM; };

// ---------- history and saving ----------
function commit(ui = true) {
  const now = JSON.stringify(S); touch(); remap();
  if (now !== last) { undoStack.push(last); if (undoStack.length > 80) undoStack.shift(); redoStack = []; last = now; dirtySave = Date.now(); }
  if (ui) renderUI();
}
function restore(json) { S = JSON.parse(json); last = json; dirtySave = Date.now(); if (!cur()) sel = null; pt = -1; meshEdit = meshEdit && !!cur()?.mesh; touch(); remap(); S.media.forEach(m => M.start(m, mediaChanged)); S.media.forEach(M.applyVideo); layout(); showRef(); renderUI(); }
const undo = () => { if (undoStack.length) { redoStack.push(last); restore(undoStack.pop()); } };
const redo = () => { if (redoStack.length) { undoStack.push(last); restore(redoStack.pop()); } };
async function autosave() {
  if (!dirtySave || Date.now()-dirtySave < 500) return; dirtySave = 0;
  try { await M.store.put('kv', 'project', last); $('status').textContent = 'Saved'; } catch { $('status').textContent = 'Could not save. The disk may be full.'; }
}
setInterval(autosave, 400);
function download(blob, name) { const a = h('a', { href: URL.createObjectURL(blob), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
async function saveFile() {
  const files = []; for (const m of S.media) if (m.type === 'image' || m.type === 'video') { const f = await M.store.get('files', m.id); if (f) files.push([m.id, f]); }
  const ref = S.ref && await M.store.get('files', 'ref'); if (ref) files.push(['ref', ref]);
  const head = new TextEncoder().encode(JSON.stringify({ app: 'openlumens', project: S, files: files.map(([id, f]) => ({ id, size: f.size, type: f.type })) }));
  const len = new Uint8Array(4); new DataView(len.buffer).setUint32(0, head.length);
  download(new Blob([len, head, ...files.map(f => f[1])]), 'My projection.openlumens'); toast('Saved to Downloads, with your pictures and videos inside.');
}
async function openFile(f) {
  try {
    const n = new DataView(await f.slice(0, 4).arrayBuffer()).getUint32(0); if (n > 5e7 || n > f.size) throw 0;
    const head = JSON.parse(await f.slice(4, 4+n).text()); if (!['openlumens', 'openmapper', 'pahana'].includes(head.app) || !Array.isArray(head.project?.surfaces) || !Array.isArray(head.project.media)) throw 0;
    let at = 4+n; for (const m of head.files) { await M.store.put('files', m.id, f.slice(at, at+m.size, m.type)); at += m.size; }
    [...M.allRuntimes().keys()].forEach(id => { M.stop(id); renderers().forEach(r => r.forget(id)); });
    restore(JSON.stringify({ ...fresh(), ...head.project })); undoStack = []; sel = null; scene = ''; renderUI(); enter(); toast('Project opened.');
  } catch { toast('This file is not an OpenLumens project.'); }
}

// ---------- drawing ----------
const editor = new Renderer($('gl'), 640, 360), thumbs = new Renderer(document.createElement('canvas'), 240, 135);
thumbs.canvas.width = 240; thumbs.canvas.height = 135;
const renderers = () => [editor, thumbs, out?.r].filter(Boolean);
const drift = new Map(), scrollOf = id => { let d = drift.get(id); if (!d) drift.set(id, d = { x: 0, y: 0 }); return d; };
let clock = 0, stamp = 0, before = performance.now(), dim = 1, autoAt = 0;
function advance() {
  const now = performance.now(), dt = Math.min(.1, (now-before)/1000); if (dt < .004) return; before = now; clock += dt; stamp++;
  M.hear();
  for (const m of S.media) { const r = M.runtime(m.id); if (!r) continue; if (m.type === 'fx') r.phase += dt*m.speed; else if (m.type === 'text' && (S.surfaces.some(s => s.look.media === m.id) || !r.n)) M.drawText(m, r, dt); }
  for (const s of S.surfaces) { const L = s.look, d = scrollOf(s.id); if (L.scrollX || L.scrollY) { d.x = (d.x+L.scrollX*dt)%1; d.y = (d.y+L.scrollY*dt)%1; } else d.x = d.y = 0; }
  dim += clamp((dark ? 0 : 1)-dim, -dt*2.5, dt*2.5);
  if (fade) { fade.t = (now-fade.at)/(fade.secs*1000); if (fade.t >= 1) fade = null; }
  if (S.autoSecs > 0 && S.scenes.length > 1) { if (!autoAt) autoAt = now; if (now-autoAt > S.autoSecs*1000) { autoAt = now; const i = S.scenes.findIndex(x => x.id === scene); playScene(S.scenes[(i+1)%S.scenes.length]); } } else autoAt = 0;
}
const ease = t => t*t*(3-2*t);
const env = (gain, maskAlpha = 1) => ({ surfaces: S.surfaces, media: mediaMap, rt: m => M.runtime(m.id), master: masterM, rev, stamp, time: clock, bass: M.sound.bass, spec: M.sound.spec, scroll: scrollOf, gain, maskAlpha, fade: fade && { from: fade.from, t: ease(clamp(fade.t, 0, 1)) } });
function frame() {
  requestAnimationFrame(frame); advance(); if (starting && !live()) return;
  editor.draw(env(S.bright, S.ref ? .75 : 1));
  paintOver($('over'), true); if (stamp%6 === 0) paintThumbs(); if (stamp%4 === 0) { const a = $('ambient').getContext('2d'); a.globalAlpha = .25; a.fillStyle = '#000'; a.fillRect(0, 0, 32, 18); a.filter = 'blur(2px)'; a.drawImage($('gl'), 0, 0, 32, 18); a.filter = 'none'; }
}
function plainMedia(m, w, h2) { // one media item filling a small picture
  if (thumbs.canvas.width !== w) thumbs.canvas.width = w; if (thumbs.canvas.height !== h2) thumbs.canvas.height = h2;
  const id = 'thumb'; thumbs.draw({ ...env(1), fade: null, master: [1,0,0,0,1,0,0,0,1], rev: 1, surfaces: [{ id, type: 'quad', pts: G.IDENT, look: look(m.id, { fit: m.type === 'text' || m.type === 'test' ? 'whole' : 'fill' }) }] }); return thumbs.canvas;
}
function paintThumbs() {
  const box = $('library').getBoundingClientRect();
  document.querySelectorAll('.item').forEach(b => {
    const m = mediaMap.get(b.dataset.key), r = m && M.runtime(m.id), c = b.firstChild; if (!r?.ready) return;
    const moving = b.matches(':hover') || !c.dataset.done || (m.type !== 'fx' && m.type !== 'image'); if (!moving) return;
    const q = b.getBoundingClientRect(); if (q.bottom < box.top || q.top > box.bottom) return;
    const x = c.getContext('2d'); x.clearRect(0, 0, 240, 135); x.drawImage(plainMedia(m, 240, 135), 0, 0); c.dataset.done = 1;
  });
  const c = $('crop'), s = cur(); if (c && s && s.type !== 'mask') paintCrop(c, s);
}

// ---------- stage ----------
let R = { x: 0, y: 0, w: 1, h: 1 };
function layout() {
  const b = $('stage').getBoundingClientRect(), pad = 30, top = 62, low = step >= 0 ? 142 : pad, k = Math.min((b.width-pad*2)/S.w, (b.height-top-low)/S.h)*view.z;
  R = { w: S.w*k, h: S.h*k }; R.x = (b.width-R.w)/2+view.x; R.y = top+(b.height-top-low-R.h)/2+view.y;
  const s = $('sheet').style; s.left = R.x+'px'; s.top = R.y+'px'; s.width = R.w+'px'; s.height = R.h+'px';
  const d = devicePixelRatio, q = Math.min(1, S.w/(R.w*d)), W = Math.max(2, Math.round(R.w*d*q)), H = Math.max(2, Math.round(R.h*d*q));
  if ($('gl').width !== W || $('gl').height !== H) { $('gl').width = W; $('gl').height = H; }
  const o = $('over'); o.width = Math.round(b.width*d); o.height = Math.round(b.height*d);
}
new ResizeObserver(layout).observe($('stage'));
const toStage = e => { const b = $('over').getBoundingClientRect(); return [(e.clientX-b.left-R.x)/R.w, (e.clientY-b.top-R.y)/R.h]; };
const handles = s => masterEdit ? S.master : s ? (s.mesh && meshEdit ? G.meshHandles(s, masterM) : G.worldPts(s, masterM)) : [];

function paintOver(c, ed) {
  const x = c.getContext('2d'), W = c.width, H = c.height; x.setTransform(1,0,0,1,0,0); x.clearRect(0, 0, W, H);
  const d = ed ? devicePixelRatio : 1, box = ed ? { x: R.x*d, y: R.y*d, w: R.w*d, h: R.h*d } : { x: 0, y: 0, w: W, h: H }, P = p => [box.x+p[0]*box.w, box.y+p[1]*box.h], u = ed ? d : Math.max(1, W/1280);
  const path = (pts, close = true) => { x.beginPath(); pts.forEach((p, i) => x[i ? 'lineTo' : 'moveTo'](...P(p))); if (close) x.closePath(); };
  if (grid) {
    x.fillStyle = '#000'; x.fillRect(box.x, box.y, box.w, box.h); x.lineWidth = u; x.strokeStyle = '#fff';
    for (let i = 0; i <= 16; i++) { x.globalAlpha = i%4 ? .45 : 1; path([[i/16,0],[i/16,1]], false); x.stroke(); path([[0,i/16],[1,i/16]], false); x.stroke(); } x.globalAlpha = 1;
    x.strokeStyle = '#ffb340'; x.lineWidth = 4*u; x.strokeRect(box.x+2*u, box.y+2*u, box.w-4*u, box.h-4*u);
    x.beginPath(); x.arc(box.x+box.w/2, box.y+box.h/2, box.h*.3, 0, 7); x.stroke();
    x.fillStyle = '#fff'; x.font = `600 ${box.h*.05}px "Segoe UI",sans-serif`; x.textAlign = 'center'; x.fillText('Turn the focus ring until this is sharp', box.x+box.w/2, box.y+box.h*.52); return;
  }
  const s = cur(), recent = performance.now()-shownAt < 1500;
  if (!ed && !(S.guides && (recent || draft))) return;
  if (ed) for (const o of S.surfaces) { if (o === s || !o.look.on) continue; path(G.outline(o, masterM)); x.strokeStyle = o.color; x.globalAlpha = o.id === over ? 1 : .55; x.lineWidth = (o.id === over ? 2 : 1)*u; x.setLineDash(o.type === 'mask' ? [5*u,4*u] : []); x.stroke(); } x.globalAlpha = 1; x.setLineDash([]);
  if (masterEdit) { path(S.master); x.strokeStyle = '#ffb340'; x.lineWidth = 2*u; x.stroke(); }
  else if (s) {
    if (s.mesh && meshEdit) { x.strokeStyle = s.color; x.globalAlpha = .6; x.lineWidth = u; for (const l of G.meshLines(s, masterM)) { path(l, false); x.stroke(); } x.globalAlpha = 1; }
    path(G.outline(s, masterM)); x.strokeStyle = '#000'; x.lineWidth = 4*u; x.globalAlpha = .5; x.stroke(); x.globalAlpha = 1; x.strokeStyle = s.color; x.lineWidth = 2*u; x.stroke();
  }
  if (ed && flash) { // a short ring where the new picture went
    const t = (performance.now()-flash.at)/520, f = S.surfaces.find(o => o.id === flash.id); if (t >= 1 || !f || calm.matches) flash = null;
    else { path(G.outline(f, masterM)); x.strokeStyle = '#fff'; x.globalAlpha = (1-t)*.8; x.lineWidth = (2+22*(1-(1-t)**3))*u; x.stroke(); x.globalAlpha = 1; }
  }
  const hs = handles(s);
  if (!s?.locked || masterEdit) hs.forEach((p, i) => {
    const q = P(p), on = i === pt;
    if (on && (recent || !ed)) { x.strokeStyle = '#fff'; x.lineWidth = u; x.globalAlpha = .7; path([[p[0],0],[p[0],1]], false); x.stroke(); path([[0,p[1]],[1,p[1]]], false); x.stroke(); x.globalAlpha = 1; }
    if (!ed) return; const want = drag?.kind === 'pt' && on ? 11 : i === hot ? 9 : on ? 7.5 : 6; grow[i] = calm.matches ? want : (grow[i] ?? 0)+(want-(grow[i] ?? 0))*.28; x.beginPath(); x.arc(q[0], q[1], grow[i]*d, 0, 7); x.shadowColor = '#0009'; x.shadowBlur = 5*d; x.fillStyle = '#fff'; x.fill(); x.shadowBlur = 0; x.beginPath(); x.arc(q[0], q[1], Math.max(1, grow[i]-2.6)*d, 0, 7); x.fillStyle = on ? '#1c1c1f' : masterEdit ? '#ffb340' : s.color; x.fill();
  });
  if (ed && s && !masterEdit && !s.locked && !meshEdit && !draft) for (const [k, q] of Object.entries(knobs(s))) {
    const a = q[0]*d, b = q[1]*d; x.beginPath(); x.arc(a, b, 11*d, 0, 7); x.fillStyle = '#f5f5f7'; x.fill(); x.fillStyle = '#1b1c1e'; x.font = `${14*d}px "Segoe UI Symbol",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(k === 'turn' ? '↻' : '⤡', a, b+d); x.textBaseline = 'alphabetic';
  }
  if (draft?.pts.length) {
    const col = tool === 'mask' ? '#ff595e' : '#ffb340'; path([...draft.pts, ...(draft.at ? [draft.at] : [])], false); x.strokeStyle = col; x.lineWidth = 2*u; x.stroke();
    draft.pts.forEach((p, i) => { x.beginPath(); x.arc(...P(p), (i ? 4 : 7)*u, 0, 7); x.fillStyle = i ? col : '#fff'; x.fill(); });
  }
}
function knobs(s) { // turn and size buttons, in screen pixels
  const b = G.bbox(G.worldPts(s, masterM)), X = p => R.x+p*R.w, Y = p => R.y+p*R.h, c = $('stage').getBoundingClientRect();
  const fit = (x, y) => [clamp(x, 14, c.width-14), clamp(y, 14, c.height-14)];
  return { turn: fit(X(b[0]+b[2]/2), Y(b[1])-26), size: fit(X(b[0]+b[2])+24, Y(b[1]+b[3])+24) };
}
const back = p => { const m = G.invert(masterM); return G.apply(m, p[0], p[1]).slice(0, 2); };
function setHandle(s, i, p) {
  if (masterEdit) { const old = S.master[i]; S.master[i] = p; if (!G.homography(S.master)) S.master[i] = old; }
  else if (s.mesh && meshEdit) s.mesh.pts[i] = G.mapper(G.worldPts(s, masterM)).from(p[0], p[1]);
  else s.pts[i] = back(p);
  shownAt = performance.now(); touch();
}
function movePts(s, f) { s.pts = s.pts.map(p => back(f(G.apply(masterM, p[0], p[1]).slice(0, 2)))); shownAt = performance.now(); touch(); }
function snap(p, s, e) {
  if (e.altKey) return p; const t = [...G.IDENT, [.5,.5]]; for (const o of S.surfaces) if (o !== s && o.look.on) t.push(...G.worldPts(o, masterM));
  let best = 9, r = p; for (const q of t) { const d = Math.hypot((q[0]-p[0])*R.w, (q[1]-p[1])*R.h); if (d < best) { best = d; r = [...q]; } } return r;
}
const hitShape = p => [...S.surfaces].reverse().find(s => s.look.on && G.inside(G.outline(s, masterM), p[0], p[1]));
let drag = null;
$('over').addEventListener('pointerdown', e => {
  const p = toStage(e), px = [e.offsetX, e.offsetY], s = cur(); $('over').focus(); $('over').setPointerCapture(e.pointerId);
  if (e.button) { drag = { kind: 'pan', px, v: { ...view } }; return; }
  if (tool) {
    if (draft.pts.length > 2 && Math.hypot((draft.pts[0][0]-p[0])*R.w, (draft.pts[0][1]-p[1])*R.h) < 11) return finishDraft();
    if (draft.pts.length < 64) draft.pts.push(snap(p, null, e)); drag = { kind: 'draw', p }; return;
  }
  if (!s?.locked || masterEdit) {
    let best = 14, hit = -1; handles(s).forEach((q, i) => { const d = Math.hypot((q[0]-p[0])*R.w, (q[1]-p[1])*R.h); if (d < best) { best = d; hit = i; } });
    if (hit >= 0) { pt = hit; const q = handles(s)[hit]; drag = { kind: 'pt', off: [q[0]-p[0], q[1]-p[1]] }; shownAt = performance.now(); return; }
    if (s && !masterEdit && !meshEdit) for (const [k, q] of Object.entries(knobs(s))) if (Math.hypot(q[0]-px[0], q[1]-px[1]) < 13) { drag = { kind: k, p, pts: clone(s.pts), c: G.centre(G.worldPts(s, masterM)) }; return; }
  }
  if (masterEdit) return;
  const o = s && G.inside(G.outline(s, masterM), p[0], p[1]) && !e.ctrlKey ? s : hitShape(p); pt = -1;
  if (!o) { drag = { kind: 'pan', px, v: { ...view }, click: true }; return; }
  if (o.id !== sel) select(o.id); if (!o.locked) drag = { kind: 'move', p, pts: clone(o.pts) };
});
$('over').addEventListener('pointermove', e => {
  const p = toStage(e), s = cur(); if (draft) draft.at = p;
  if (!drag) { hot = !s?.locked || masterEdit ? handles(s).findIndex(q => Math.hypot((q[0]-p[0])*R.w, (q[1]-p[1])*R.h) < 14) : -1; $('over').style.cursor = tool ? 'crosshair' : (!s?.locked || masterEdit) && handles(s).some(q => Math.hypot((q[0]-p[0])*R.w, (q[1]-p[1])*R.h) < 14) ? 'grab' : hitShape(p) ? 'move' : 'default'; return; }
  if (drag.kind === 'pan') { const dx = e.offsetX-drag.px[0], dy = e.offsetY-drag.px[1]; if (Math.hypot(dx, dy) > 4) drag.click = false; if (!drag.click) { view.x = drag.v.x+dx; view.y = drag.v.y+dy; layout(); } return; }
  if (drag.kind === 'draw') { const q = draft.pts.at(-1); if (Math.hypot((q[0]-p[0])*R.w, (q[1]-p[1])*R.h) > 16 && draft.pts.length < 64) draft.pts.push(p); return; }
  drag.moved = true;
  if (drag.kind === 'pt') return setHandle(s, pt, snap([p[0]+drag.off[0], p[1]+drag.off[1]], s, e));
  s.pts = clone(drag.pts);
  if (drag.kind === 'move') return movePts(s, q => [q[0]+p[0]-drag.p[0], q[1]+p[1]-drag.p[1]]);
  const c = drag.c, asp = S.w/S.h, v = q => [(q[0]-c[0])*asp, q[1]-c[1]], a = v(drag.p), b = v(p);
  if (drag.kind === 'size') { const k = clamp(Math.hypot(...b)/Math.max(.001, Math.hypot(...a)), .05, 20); movePts(s, q => [c[0]+(q[0]-c[0])*k, c[1]+(q[1]-c[1])*k]); }
  else { let t = Math.atan2(b[1], b[0])-Math.atan2(a[1], a[0]); if (e.shiftKey) t = Math.round(t/(Math.PI/12))*Math.PI/12; const C = Math.cos(t), N = Math.sin(t); movePts(s, q => { const w = v(q); return [c[0]+(w[0]*C-w[1]*N)/asp, c[1]+w[0]*N+w[1]*C]; }); }
});
const endDrag = () => { const d = drag; drag = null; if (d?.click) select(null); else if (d?.moved) { commit(); if (d.kind === 'pt') guideDid('moved'); } };
$('over').addEventListener('pointerup', endDrag); $('over').addEventListener('pointercancel', endDrag);
$('over').addEventListener('contextmenu', e => e.preventDefault());
$('over').addEventListener('dblclick', e => {
  if (tool) return finishDraft(); const s = cur(); if (!s || s.locked || (s.type !== 'poly' && s.type !== 'mask') || s.pts.length >= 64) return;
  const p = toStage(e), w = G.worldPts(s, masterM); let best = 14, at = -1;
  w.forEach((a, i) => { const b = w[(i+1)%w.length], ax = a[0]*R.w, ay = a[1]*R.h, ex = b[0]*R.w-ax, ey = b[1]*R.h-ay, qx = p[0]*R.w-ax, qy = p[1]*R.h-ay, t = clamp((qx*ex+qy*ey)/(ex*ex+ey*ey||1), 0, 1), d = Math.hypot(qx-ex*t, qy-ey*t); if (d < best && t > .02 && t < .98) { best = d; at = i; } });
  if (at >= 0) { s.pts.splice(at+1, 0, back(p)); pt = at+1; commit(); }
});
$('over').addEventListener('wheel', e => {
  e.preventDefault(); const p = toStage(e), z = clamp(view.z*Math.exp(-e.deltaY*.0015), .4, 12); view.z = z; layout();
  view.x += e.offsetX-(R.x+p[0]*R.w); view.y += e.offsetY-(R.y+p[1]*R.h); layout();
}, { passive: false });

function select(id) { sel = id; pt = -1; meshEdit = false; renderUI(); }
function addShape(type, pts, media) {
  const n = S.surfaces.filter(s => s.type === type).length+1, used = S.surfaces.map(s => s.color), color = type === 'mask' ? '#ff595e' : COLOURS.find(c => !used.includes(c)) || COLOURS[S.surfaces.length%8];
  const k = (S.surfaces.length%5)*.03, hw = .16, hh = type === 'circle' ? hw*S.w/S.h : .22;
  const s = { id: uid(), type, name: `${NAMES[type]} ${n}`, color, locked: false, pts: pts || [[.5-hw,.5-hh],[.5+hw,.5-hh],[.5+hw,.5+hh],[.5-hw,.5+hh]].map(([x,y]) => back([x+k, y+k])), mesh: null, smooth: false, look: look(type === 'mask' ? null : media || cur()?.look.media || 'test') };
  S.surfaces.push(s); sel = s.id; pt = -1; meshEdit = masterEdit = false; commit(); return s;
}
function setTool(t) { tool = tool === t ? '' : t; draft = tool ? { pts: [], at: null } : null; masterEdit = false; if (tool) grid = false; renderUI(); }
function finishDraft() {
  const d = draft, t = tool; tool = ''; draft = null; drag = null;
  const pts = d.pts.filter((p, i, a) => !i || Math.hypot((p[0]-a[i-1][0])*R.w, (p[1]-a[i-1][1])*R.h) > 3);
  if (pts.length > 2) addShape(t, pts.map(back)); else { renderUI(); toast('A shape needs at least 3 points.'); }
}
function removeShape(id = sel) { const i = S.surfaces.findIndex(s => s.id === id); if (i < 0) return; const [x] = S.surfaces.splice(i, 1); if (sel === id) sel = null; pt = -1; meshEdit = false; commit(); toast(`${x.name} deleted.`, { action: ['Undo', undo] }); }
function duplicate() { const s = cur(); if (!s) return; const c = clone(s); c.id = uid(); c.name += ' copy'; c.color = COLOURS[S.surfaces.length%8]; c.pts = c.pts.map(p => [p[0]+.03, p[1]+.03]); S.surfaces.splice(S.surfaces.indexOf(s)+1, 0, c); sel = c.id; commit(); }

// ---------- media ----------
function mediaChanged(m) { if (m) drawLibrary(); }
async function give(m) {
  const r = M.runtime(m.id); if ((m.type === 'camera' || m.type === 'screen') && !r?.ready && !r?.stream) return connect(m);
  const s = cur(); if (s && s.type !== 'mask') { s.look.media = m.id; s.look.crop = [0,0,1,1]; s.look.on = true; commit(); } else addShape('quad', null, m.id);
  flash = { id: sel, at: performance.now() }; guideDid('picked');
}
async function importFiles(files, target) {
  let first = null;
  for (const f of files) {
    if (/\.(openlumens|openmapper|pahana)$/i.test(f.name)) return openFile(f);
    const type = f.type.startsWith('image/') ? 'image' : f.type.startsWith('video/') || /\.(mp4|webm|mov|mkv|m4v)$/i.test(f.name) ? 'video' : null;
    if (!type) { toast(`${f.name} is not a picture or a video.`); continue; }
    const m = { id: uid(), type, name: f.name.replace(/\.\w+$/, ''), ...(type === 'video' && { speed: 1, volume: 0, loop: true, paused: false }) };
    try { await M.store.put('files', m.id, f); } catch { toast('There is not enough free disk space for this file.'); continue; }
    S.media.unshift(m); remap(); M.start(m, mediaChanged); first ||= m;
  }
  if (!first) return; const t = target || (cur()?.type !== 'mask' && cur());
  if (t) { t.look.media = first.id; t.look.crop = [0,0,1,1]; sel = t.id; commit(); } else addShape('quad', null, first.id);
}
async function connect(m, type) {
  type ||= m.type;
  try {
    const st = type === 'camera' ? await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1920 }, height: { ideal: 1080 } } }) : await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 60 }, audio: false });
    const isNew = !m; m ||= { id: uid(), type, name: type === 'camera' ? 'Camera' : 'App window' };
    if (isNew) S.media.unshift(m); remap(); await M.start(m, mediaChanged, st); if (isNew) give(m); else renderUI();
  } catch (e) { if (type === 'camera' || e.name !== 'NotAllowedError') toast(type === 'camera' ? 'The camera did not start. Check that it is allowed and not used by another app.' : 'That window could not be shared.'); }
}
function removeMedia(m) { // its file stays until the next start, so Undo can bring it back
  if (S.surfaces.some(s => s.look.media === m.id)) for (const s of S.surfaces) if (s.look.media === m.id) s.look.media = 'test';
  S.media = S.media.filter(x => x.id !== m.id); const v = M.runtime(m.id)?.video; if (m.type === 'camera' || m.type === 'screen') M.stop(m.id); else v?.pause(); commit(); toast(`${m.name} removed.`, { action: ['Undo', undo] });
}

// ---------- scenes ----------
const looksNow = () => Object.fromEntries(S.surfaces.filter(s => s.type !== 'mask').map(s => [s.id, clone(s.look)]));
function withThumb(f) {
  editor.draw({ ...env(S.bright), fade: null }); const c = h('canvas', { width: 160, height: Math.round(160*S.h/S.w) }), x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.drawImage($('gl'), 0, 0, c.width, c.height); f(c.toDataURL('image/jpeg', .7));
}
function addScene() { withThumb(thumb => { const x = { id: uid(), name: `Scene ${S.scenes.length+1}`, thumb, looks: looksNow() }; S.scenes.push(x); scene = x.id; commit(); }); }
function playScene(x) {
  if (!x) return; if (S.fadeSecs > 0) fade = { from: looksNow(), at: performance.now(), secs: S.fadeSecs, t: 0 };
  for (const s of S.surfaces) if (s.type !== 'mask') { const L = x.looks[s.id]; s.look = L ? clone(L) : { ...s.look, on: false }; if (!mediaOf(s.look.media)) s.look.media = 'test'; }
  scene = x.id; autoAt = performance.now(); touch(); renderUI();
}

// ---------- projector ----------
let screens = null; const live = () => out && !out.win.closed;
async function findScreens() {
  if (!('getScreenDetails' in window)) return null;
  try { screens = await window.getScreenDetails(); screens.onscreenschange = () => renderUI(); } catch { toast('Allow “manage windows on all displays” so OpenLumens can find the projector.', { ms: 7000 }); } return screens;
}
const label = s => `${s.label || 'Screen'} (${s.width} × ${s.height})`;
const pickScreen = () => { const all = screens?.screens || [], other = all.filter(s => s !== screens.currentScreen); return all.find(s => label(s) === S.screen) || other.find(s => !s.isPrimary) || other[0]; };
async function goLive() {
  if (out && !out.win.closed) { out.win.close(); out = null; return renderUI(); }
  await findScreens(); const t = pickScreen();
  const win = window.open('output.html', 'openlumens-out', t ? `popup,left=${t.left},top=${t.top},width=${t.width},height=${t.height},fullscreen` : 'popup,width=960,height=540');
  if (!win) return toast('The projector window was blocked. Allow pop-ups for OpenLumens and try again.');
  if (!t) toast(!('getScreenDetails' in window) ? 'Drag the new window onto the projector, then click inside it.' : screens?.screens.length > 1 ? 'Choose the projector in the Projector settings.' : 'No second screen found, so a test window opened. Connect the projector, press Windows + P and choose Extend.', { ms: 8000 });
  await new Promise(ok => { const w = setInterval(() => { if (win.closed || (win.location.href.includes('output.html') && win.document.readyState !== 'loading' && win.document.getElementById('pic'))) { clearInterval(w); ok(); } }, 40); });
  if (win.closed) return;
  const doc = win.document, pic = doc.getElementById('pic'), ov = doc.getElementById('over'), hint = doc.getElementById('hint');
  const size = () => { const d = win.devicePixelRatio, W = Math.round(win.innerWidth*d), H = Math.round(win.innerHeight*d); if (W < 2 || H < 2) return; for (const c of [pic, ov]) { c.width = W; c.height = H; } if (full() && (S.w !== W || S.h !== H)) { S.w = W; S.h = H; commit(); layout(); } };
  const full = () => !!doc.fullscreenElement || win.matchMedia('(display-mode: fullscreen)').matches || (t && win.innerWidth >= t.width-1 && win.innerHeight >= t.height-1);
  try { out = { win, r: new Renderer(pic, 1280, 720) }; } catch (e) { win.close(); return toast(e.message); }
  const me = out, manual = !('getScreenDetails' in window); if (manual) hint.textContent = 'Move this window to the projector, then click here'; const check = () => { hint.style.display = (t || manual) && !full() ? 'grid' : 'none'; size(); if (full()) guideDid('live'); drawTools(); drawGuide(); };
  win.addEventListener('resize', check); doc.addEventListener('fullscreenchange', check); hint.onclick = () => doc.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  win.addEventListener('message', e => { if (e.source === window && e.data === 'fill') hint.onclick(); });
  me.full = full; me.fill = () => { try { win.postMessage('fill', { targetOrigin: location.origin, delegate: 'fullscreen' }); } catch { win.focus(); toast('Click once on the projector picture to fill the screen.'); } }; me.fixed = !!t;
  win.addEventListener('dblclick', () => doc.fullscreenElement ? doc.exitFullscreen() : hint.onclick()); win.addEventListener('keydown', keys);
  win.addEventListener('pagehide', () => { if (out === me) { out = null; renderUI(); } });
  win.navigator.wakeLock?.request('screen').catch(() => {}); size(); setTimeout(check, 900); 
  const loop = () => { if (win.closed || out !== me) return; win.requestAnimationFrame(loop); advance(); me.r.draw(env(S.bright*dim)); paintOver(ov, false); }; loop(); if (!me.fixed && !manual) guideDid('live'); renderUI();
}
addEventListener('pagehide', () => out?.win.close());

// ---------- panels ----------
const sl = (name, obj, key, min, max, step, { fmt = v => Math.round(v*100)+'%', def, after } = {}) => slider(name, { value: obj[key], min, max, step, fmt, def, set: v => { obj[key] = v; touch(); after?.(); }, done: () => commit(false) });
const tog = (name, obj, key, after) => toggle(name, obj[key], () => { obj[key] = !obj[key]; after?.(); commit(); });
const seg = (name, obj, key, opts, after) => segments(name, obj[key], opts, v => { obj[key] = v; after?.(); commit(); });
const choose = (name, obj, key, opts) => menu(name, obj[key], opts, v => { obj[key] = v; commit(); });
const colour = (name, obj, key, after) => swatch(name, obj[key], v => { obj[key] = v; after?.(); }, () => commit(false));
const note = t => h('p', { className: 'note' }, t), row = (...k) => h('div', { className: 'btns' }, k);
const x2 = v => v.toFixed(1)+'×';
const repaint = m => () => { const c = document.querySelector(`.item[data-key="${m.id}"] canvas`); if (c) delete c.dataset.done; };

function itemButton(m) {
  const r = M.runtime(m.id), on = cur()?.look.media === m.id;
  const b = h('button', { type: 'button', key: m.id, className: 'item' + (on ? ' used' : ''), title: m.name, ariaPressed: String(on), draggable: true, onclick: () => give(m), ondragstart: e => { e.dataTransfer.setData('text/openlumens', m.id); e.dataTransfer.effectAllowed = 'copy'; } }, h('canvas', { width: 240, height: 135 }), r?.error && h('em', {}, r.error), h('span', {}, m.name), h('i', { className: 'tick' }, icon('check')));
  return b;
}
const choosePictures = () => { $('pick').accept = 'image/*,video/*,.mkv'; $('pick').click(); };
function drawLibrary() {
  const own = S.media.filter(m => m.type !== 'fx'), fx = S.media.filter(m => m.type === 'fx');
  sync($('adds'), [btn('Photo or video', choosePictures, { icon: 'photo' }), btn('Words', () => { const m = words('text', 'Words', { text: 'Your words' }); S.media.unshift(m); M.start(m, mediaChanged); remap(); give(m); }, { icon: 'text' }), btn('Camera', () => connect(null, 'camera'), { icon: 'camera' }), btn('App window', () => connect(null, 'screen'), { icon: 'app', title: 'Show any open window on the wall, such as YouTube, a game or a slideshow' })]);
  sync($('own'), own.map(itemButton), true); sync($('fx'), fx.map(itemButton), true);
}
function rename(e, s) { const n = e.currentTarget; n.readOnly = false; n.select(); }
function shapeRow(s) {
  const mv = d => e => { e.stopPropagation(); const i = S.surfaces.indexOf(s), j = i+d; if (j < 0 || j >= S.surfaces.length) return; S.surfaces.splice(i, 1); S.surfaces.splice(j, 0, s); commit(); }, act = f => e => { e.stopPropagation(); f(); commit(); };
  return h('div', { key: s.id, className: 'row' + (s.id === sel ? ' sel' : '') + (s.look.on ? '' : ' off'), style: `--c:${s.color}`, onclick: () => { if (s.id !== sel) { masterEdit = false; select(s.id); } } }, h('i'),
    h('input', { value: s.name, ariaLabel: `${s.name}, double-click to rename`, readOnly: true, ondblclick: rename, onblur: e => { const n = e.currentTarget; if (!n.readOnly) { n.readOnly = true; s.name = n.value.trim() || s.name; commit(); } }, onkeydown: e => { if (!e.currentTarget.readOnly) e.stopPropagation(); if (e.key === 'Enter') e.currentTarget.readOnly ? rename(e) : e.currentTarget.blur(); } }),
    btn('Bring forward', mv(1), { icon: 'up', hide: true, className: 'sub' }), btn('Send back', mv(-1), { icon: 'down', hide: true, className: 'sub' }),
    btn(s.locked ? 'Unlock' : 'Lock', act(() => { s.locked = !s.locked; }), { icon: s.locked ? 'lock' : 'unlock', hide: true, className: s.locked ? 'set' : 'sub' }), btn(s.look.on ? 'Hide' : 'Show', act(() => { s.look.on = !s.look.on; }), { icon: s.look.on ? 'eye' : 'noeye', hide: true, className: s.look.on ? 'sub' : 'set' }));
}
function mediaPart(m) {
  if (!m) return null; const rt = M.runtime(m.id), gone = m.id !== 'test' && m.type !== 'fx' && btn('Remove', () => removeMedia(m), { icon: 'trash', title: 'Remove it from your pictures' });
  if (m.type === 'fx') return part('Effect', colour('Main colour', m, 'a', repaint(m)), colour('Back colour', m, 'b', repaint(m)), sl('Speed', m, 'speed', 0, 4, .05, { fmt: x2, def: 1 }), sl('Detail', m, 'scale', .3, 3, .05, { fmt: x2, def: 1, after: repaint(m) }), row(btn('Make a copy', () => { const c = { ...clone(m), id: uid(), name: m.name + ' copy' }; S.media.splice(S.media.indexOf(m)+1, 0, c); M.start(c, mediaChanged); remap(); give(c); }, { icon: 'copy', title: 'Use the same effect with other colours on another shape' }), m.id !== 'fx-' + m.fx && btn('Remove copy', () => removeMedia(m), { icon: 'trash' })));
  if (m.type === 'text') return part('Words', seg('Show', m, 'kind', [['text','Words'],['clock','Clock'],['countdown','Countdown']]), m.kind !== 'clock' && h('textarea', { rows: 2, value: m.text, key: 'text-' + m.id, ariaLabel: 'Words', placeholder: m.kind === 'countdown' ? 'Words to show at zero' : 'Your words', oninput: e => { m.text = e.currentTarget.value; }, onchange: () => commit(false) }), m.kind === 'countdown' && sl('Minutes', m, 'minutes', 1, 120, 1, { fmt: v => v }), m.kind === 'countdown' && row(btn('Start again', () => { M.runtime(m.id).t0 = Date.now(); }, { icon: 'turn' })), m.kind === 'clock' && tog('Show seconds', m, 'seconds'),
    choose('Letters', m, 'font', Object.keys(M.FONTS).map(k => [k, k])), colour('Colour', m, 'colour'), sl('Size', m, 'size', .2, 2, .05, { def: 1 }), sl('Glow', m, 'glow', 0, 1, .05, { def: 0 }), sl('Run sideways', m, 'scroll', -3, 3, .1, { fmt: x2, def: 0 }), tog('Bold', m, 'bold'), tog('See-through background', m, 'clear'), !m.clear && colour('Background', m, 'back'), seg('Picture shape', m, 'shape', [['wide','Wide'],['banner','Banner'],['square','Square'],['tall','Tall']]), row(gone));
  if (m.type === 'video') { const ap = () => M.applyVideo(m); return part('Video', row(btn(m.paused ? 'Play' : 'Pause', () => { m.paused = !m.paused; ap(); commit(); }, { icon: m.paused ? 'play' : 'pause' }), btn('Restart', () => { rt.video.currentTime = 0; }, { icon: 'back' }), gone), sl('Speed', m, 'speed', .1, 4, .1, { fmt: x2, def: 1, after: ap }), sl('Sound', m, 'volume', 0, 1, .05, { after: ap }), tog('Repeat', m, 'loop', ap)); }
  if (m.type === 'camera' || m.type === 'screen') return part('Video', row(btn('Choose again', () => connect(m), { icon: 'turn' }), gone));
  return m.id === 'test' ? null : part('Picture', row(gone));
}
function drawSide() {
  const s = cur(), L = s?.look, kids = [];
  sync($('shapes'), S.surfaces.length ? [...S.surfaces].reverse().map(shapeRow) : [h('p', { className: 'note', key: 'none' }, 'No shapes yet. Add one above the picture, or choose a ready-made layout.')], true);
  sync($('sidehead'), [segments('Settings for', s ? 'shape' : 'room', [['shape','Shape'],['room','Projector']], v => { masterEdit = false; if (v === 'room') select(null); else if (S.surfaces.length) select(lastSel && S.surfaces.some(x => x.id === lastSel) ? lastSel : S.surfaces.at(-1).id); }, { bare: true })]);
  if (!s) {
    const all = screens?.screens || [];
    kids.push(part('Projector', all.length > 1 ? choose('Show on', S, 'screen', [['','Second screen'], ...all.map(x => [label(x), label(x)])]) : note('Connect the projector, press Windows + P and choose Extend.'), !all.length && 'getScreenDetails' in window && row(btn('Find my screens', async () => { await findScreens(); renderUI(); }, { icon: 'beam' })),
      sl('Brightness', S, 'bright', 0, 1, .01, { def: 1 }), tog('Corner lines on the wall', S, 'guides'), note(`Picture size ${S.w} × ${S.h}. It follows the projector.`)),
      part('Line up everything', note('Did the projector move? Pull the four corners once and every shape follows.'), row(btn(masterEdit ? 'Done' : 'Line up', () => { masterEdit = !masterEdit; pt = -1; renderUI(); }, { icon: masterEdit ? 'check' : 'expand', className: masterEdit ? 'on' : '' }), btn('Reset', () => { S.master = clone(G.IDENT); commit(); }, { icon: 'undo' }))),
      part('Photo of the object', note('Put a photo behind the picture and plan at your desk. It is not projected.'), row(btn('Choose photo', () => { $('pick').accept = 'image/*'; $('pick').dataset.ref = 1; $('pick').click(); }, { icon: 'photo' }), S.ref && btn('Remove', () => { S.ref = false; showRef(); commit(); }, { icon: 'trash' })), S.ref && sl('Strength', S, 'refOpacity', .1, 1, .05, { after: showRef })),
      part('Move to music', note('Choose where the sound comes from. Then turn on “Move to music” for a shape, or use the Sound bars effect.'), row(btn('Microphone', () => hearFrom('mic'), { icon: 'mic', className: M.sound.on === 'mic' ? 'on' : '' }), btn('Computer sound', () => hearFrom('pc'), { icon: 'sound', className: M.sound.on === 'pc' ? 'on' : '' }), M.sound.on && btn('Stop', () => { M.mute(); renderUI(); }, { icon: 'stop' })), sl('Sensitivity', M.sound, 'gain', .3, 4, .1, { fmt: x2, def: 1 })));
  } else {
    if (s.type !== 'mask') kids.push(mediaPart(mediaOf(L.media)));
    const fitKids = [], boxy = s.type === 'quad' || s.type === 'circle';
    if (boxy) {
      const mesh = (c, r) => { s.mesh = G.resampleMesh(s.mesh, c, r); meshEdit = true; pt = -1; commit(); }, num = (t, k) => slider(t, { value: s.mesh[k], min: 1, max: 8, step: 1, fmt: v => v, set: v => { mesh(k === 'c' ? v : s.mesh.c, k === 'r' ? v : s.mesh.r); }, done: () => {} });
      fitKids.push(segments('Fit by', meshEdit ? 'bend' : 'corners', [['corners','Corners'],['bend','Bend']], v => { pt = -1; if (v === 'bend' && !s.mesh) return mesh(3, 3); meshEdit = v === 'bend'; renderUI(); }, { bare: true }));
      if (s.mesh && meshEdit) fitKids.push(num('Columns', 'c'), num('Rows', 'r'), tog('Round bends', s.mesh, 'smooth'), row(btn('Make flat again', () => { s.mesh = null; meshEdit = false; commit(); }, { icon: 'undo' })));
    } else fitKids.push(tog('Round curves', s, 'smooth'), note('Double-click an edge to add a point. Choose a point and press Delete to remove it.'));
    fitKids.push(sl('Soft edge', L, 'feather', 0, 1, .01, { def: 0 }), row(btn('Fill', () => { s.pts = boxy ? G.IDENT.map(back) : (() => { const b = G.bbox(s.pts); return s.pts.map(p => back([(p[0]-b[0])/(b[2]||1), (p[1]-b[1])/(b[3]||1)])); })(); commit(); }, { icon: 'expand', title: 'Fill the whole projector picture' }), btn('Duplicate', duplicate, { icon: 'copy' }), btn('Delete', () => removeShape(), { icon: 'trash', className: 'danger' })));
    kids.push(part('Fit the object', fitKids));
    if (s.type === 'mask') kids.push(part('Mask', note('A mask keeps light off a place, such as a window or a face. It covers the shapes below it in the list.'), tog('Dark outside instead', L, 'invert'), sl('Darkness', L, 'opacity', 0, 1, .01, { def: 1 })));
    else kids.push(part('Part of the picture', h('canvas', { id: 'crop', width: 264, height: 148, onpointerdown: cropDrag, title: 'Drag a box around the part you want' }), row(btn('Whole', () => { L.crop = [0,0,1,1]; commit(); }, { icon: 'fit' }), btn('Turn', () => { L.rot = (L.rot+90)%360; commit(); }, { icon: 'turn' }), btn('Flip sideways', () => { L.flipX = !L.flipX; commit(); }, { icon: 'fliph', hide: true, className: L.flipX ? 'on' : '' }), btn('Flip upside down', () => { L.flipY = !L.flipY; commit(); }, { icon: 'flipv', hide: true, className: L.flipY ? 'on' : '' })), seg('Fit', L, 'fit', [['stretch','Stretch'],['fill','Fill'],['whole','Show all']])),
      part('Colour and light', sl('Strength', L, 'opacity', 0, 1, .01, { def: 1 }), sl('Brightness', L, 'bright', 0, 2, .01, { def: 1 }), sl('Contrast', L, 'contrast', 0, 2, .01, { def: 1 }), sl('Colour', L, 'sat', 0, 2, .01, { def: 1 }), sl('Colour shift', L, 'hue', -180, 180, 1, { fmt: v => v+'°', def: 0 }), colour('Filter', L, 'tint'), tog('Negative', L, 'negative'), seg('Mix with shapes below', L, 'blend', [['normal','Cover'],['add','Add'],['screen','Soft'],['multiply','Darken']])),
      part('Tricks and movement', choose('Trick', L, 'fx', FX), L.fx !== 'none' && L.fx !== 'mirror' && sl('Amount', L, 'fxAmt', 0, 1, .01, { def: .5 }), sl('Slide across', L, 'scrollX', -1, 1, .01, { def: 0 }), sl('Slide down', L, 'scrollY', -1, 1, .01, { def: 0 }), sl('Breathe', L, 'pulse', 0, 2, .05, { fmt: v => v ? v.toFixed(2)+'/s' : 'Off', def: 0 }), seg('Move to music', L, 'react', [['none','Off'],['light','Light'],['zoom','Zoom'],['colour','Colour']], () => { if (L.react !== 'none' && !M.sound.on) toast('OpenLumens is not listening yet.', { action: ['Use microphone', () => hearFrom('mic')] }); }), L.react !== 'none' && sl('Music power', L, 'reactAmt', 0, 1, .01)));
  }
  sync($('settings'), kids);
}
async function hearFrom(k) { try { await M.listen(k); } catch (e) { toast(e.name === 'NotAllowedError' ? 'Sound was not allowed, so nothing is listening.' : e.message); } renderUI(); }
let cropView = null;
function paintCrop(c, s) {
  const m = mediaOf(s.look.media), r = m && M.runtime(m.id); if (!r?.ready || !c.offsetWidth) return; const w = m.type === 'fx' ? 16 : r.w, hh = m.type === 'fx' ? 9 : r.h, k = Math.min(264/w, 148/hh), W = Math.round(w*k), H = Math.round(hh*k);
  const x = c.getContext('2d'), ox = (264-W)/2, oy = (148-H)/2, q = s.look.crop; cropView = [ox, oy, W, H]; x.clearRect(0, 0, 264, 148);
  if (m.type === 'fx') x.drawImage(plainMedia(m, 240, 135), ox, oy, W, H); else x.drawImage(r.src, ox, oy, W, H);
  x.fillStyle = '#000a'; x.beginPath(); x.rect(ox, oy, W, H); x.rect(ox+q[0]*W, oy+q[1]*H, q[2]*W, q[3]*H); x.fill('evenodd'); x.strokeStyle = s.color; x.lineWidth = 2; x.strokeRect(ox+q[0]*W+1, oy+q[1]*H+1, q[2]*W-2, q[3]*H-2);
}
function cropDrag(e) {
  const c = e.currentTarget, L = cur().look; if (!cropView) return; c.setPointerCapture(e.pointerId); const at = ev => { const b = c.getBoundingClientRect(), k = 264/b.width; return [clamp(((ev.clientX-b.left)*k-cropView[0])/cropView[2], 0, 1), clamp(((ev.clientY-b.top)*k-cropView[1])/cropView[3], 0, 1)]; };
  const a = at(e), old = L.crop; c.onpointermove = ev => { const b = at(ev), w = Math.abs(a[0]-b[0]), hh = Math.abs(a[1]-b[1]); L.crop = w > .03 && hh > .03 ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), w, hh] : old; }; c.onpointerup = () => { c.onpointermove = c.onpointerup = null; commit(false); };
}
const openProject = () => { $('pick').accept = '.openlumens,.openmapper,.pahana'; $('pick').click(); };
function drawTools() {
  const on = live(), tri = () => { const s = addShape('poly', [[.5,.3],[.66,.7],[.34,.7]].map(back)); s.name = 'Triangle'; commit(); };
  sync($('tools'), [btn('Layouts', layoutSheet, { icon: 'layouts', title: 'Ready-made starts' }), h('hr'), btn('Rectangle', () => addShape('quad'), { icon: 'quad' }), btn('Triangle', tri, { icon: 'tri' }), btn('Circle', () => addShape('circle'), { icon: 'circle' }), btn('Draw', () => setTool('poly'), { icon: 'poly', className: tool === 'poly' ? 'on' : '', title: 'Draw your own shape' }), btn('Mask', () => setTool('mask'), { icon: 'mask', className: tool === 'mask' ? 'on' : '', title: 'Keep light off a place' }), h('hr'), btn('Fit view', fitView, { icon: 'fit', hide: true })]);
  sync($('project'), [btn('Open', openProject, { icon: 'folder' }), btn('Save', saveFile, { icon: 'save', title: 'Save a file with your pictures inside. Your work also saves by itself.' }), btn('Undo', undo, { icon: 'undo', hide: true, disabled: undoStack.length < 1 }), btn('Redo', redo, { icon: 'redo', hide: true, disabled: !redoStack.length })]);
  sync($('outputBar'), [btn('Help', helpSheet, { icon: 'help', hide: true }), btn('Phone remote', phoneSheet, { icon: 'phone', className: remote.count() ? 'on' : '' }), btn('Focus grid', () => { grid = !grid; guideDid('grid'); renderUI(); }, { icon: 'grid', className: grid ? 'on' : '', ariaPressed: String(grid) }), btn('Blackout', () => setDark(!dark), { icon: 'moon', className: dark ? 'on' : '', ariaPressed: String(dark) }), on && out.fixed && !out.full() && btn('Fill the projector', () => out.fill(), { icon: 'expand', className: 'go' }), btn(on ? 'Stop projecting' : 'Start projecting', goLive, { icon: on ? 'stop' : 'beam', className: on ? 'live' : 'go' })]);
  document.body.classList.toggle('lit', !!on && !dark);
  const s = cur(); $('tip').textContent = tool ? 'Click around the object, or hold and draw. Click the first point or press Enter to finish.' : masterEdit ? 'Pull the four corners. Every shape follows.' : s?.locked ? 'This shape is locked.' : '';
}
function drawScenes() {
  const now = S.scenes.some(x => x.id === scene);
  sync($('scenelist'), [...S.scenes.map((x, i) => h('button', { type: 'button', key: x.id, className: 'scene' + (x.id === scene ? ' sel' : ''), ariaPressed: String(x.id === scene), style: `background-image:url(${x.thumb})`, title: i < 9 ? `Press ${i+1}` : x.name, onclick: () => playScene(x) }, h('span', {}, i < 9 && h('kbd', {}, String(i+1)), x.name))), btn('Save scene', addScene, { icon: 'plus', className: 'addscene', title: 'A scene remembers what each shape shows, not where it is' })], true);
  sync($('scenectl'), [now && row(btn('Update', () => withThumb(t => { const x = S.scenes.find(y => y.id === scene); x.looks = looksNow(); x.thumb = t; commit(); toast(`${x.name} updated.`); }), { icon: 'check', title: 'Save the changes into this scene' }), btn('Delete', () => { const n = S.scenes.find(x => x.id === scene).name; S.scenes = S.scenes.filter(x => x.id !== scene); scene = ''; commit(); toast(`${n} deleted.`, { action: ['Undo', undo] }); }, { icon: 'trash', hide: true, title: 'Delete scene' })), sl('Fade', S, 'fadeSecs', 0, 5, .1, { fmt: v => v.toFixed(1)+' s' }), sl('Auto-play', S, 'autoSecs', 0, 60, 1, { fmt: v => v ? v+' s' : 'Off' })]);
}
function renderUI() { if (sel) lastSel = sel; drawTools(); drawLibrary(); drawSide(); drawScenes(); drawGuide(); tellPhones(); }
async function showRef() { const e = $('ref'); e.hidden = !S.ref; e.style.opacity = S.refOpacity; if (S.ref) { const f = await M.store.get('files', 'ref'); if (f && e.dataset.k !== S.ref) { e.src = URL.createObjectURL(f); e.dataset.k = S.ref; } } }
function fitView() { const a = { ...view }, t0 = performance.now(), go = () => { const t = calm.matches ? 1 : Math.min(1, (performance.now()-t0)/320), k = 1-(1-t)**4; view = { z: a.z+(1-a.z)*k, x: a.x*(1-k), y: a.y*(1-k) }; layout(); if (t < 1) requestAnimationFrame(go); }; go(); }
function setDark(v) { dark = v; renderUI(); }

// ---------- windows ----------
function helpSheet() {
  const rows = [['Arrow keys','Move the chosen corner one dot. With Shift, ten'],['Tab','Next corner'],['Mouse wheel','Zoom. Drag the empty space to move around'],['Alt while dragging','Do not stick to other corners'],['1 to 9','Play a scene'],['G','Focus grid'],['B','Blackout'],['Ctrl + D','Duplicate'],['Ctrl + Z, Ctrl + Y','Undo, redo'],['Delete','Remove the chosen shape or point']];
  sheet('Help', [note('OpenLumens puts pictures and video on real objects. Drag the corners of a shape onto the object while you look at the object, not at this screen.'), row(btn('Start the guide', () => { $('sheetbox').close(); startGuide(); }, { icon: 'play', className: 'go' })), h('h2', {}, 'Keys'), h('dl', {}, rows.map(r => [h('dt', {}, r[0]), h('dd', {}, r[1])]))]);
}
function layoutSheet() {
  sheet('Start with a layout', [note(S.surfaces.length ? 'A layout replaces your shapes and scenes. Undo brings them back.' : 'Choose what is closest to your object, then drag the corners to fit.'), h('div', { className: 'cards' }, LAYOUTS.map(x => { const b = h('button', { type: 'button', className: 'card', onclick: () => useLayout(x) }); b.innerHTML = preview(x); b.append(h('b', {}, x.name), h('span', {}, x.note)); return b; }))], { wide: true });
}
function useLayout(x) {
  $('sheetbox').close(); let banner = null;
  if (x.shapes.some(s => s.media === 'banner')) { banner = words('text', 'Banner', { text: 'Welcome', shape: 'banner', scroll: .6, glow: .4 }); S.media.unshift(banner); remap(); M.start(banner, mediaChanged); }
  S.surfaces = x.shapes.map((s, i) => ({ id: uid(), type: s.type, name: s.name, color: COLOURS[i%8], locked: false, pts: s.pts.map(p => [...p]), mesh: null, smooth: false, look: look(s.media === 'banner' ? banner.id : s.media, clone(s.look)) }));
  S.scenes = []; scene = ''; sel = S.surfaces.at(-1)?.id || null; pt = -1; meshEdit = masterEdit = false; commit(); toast(x.shapes.length ? `${x.name} layout added.` : 'Everything cleared.', { action: ['Undo', undo] });
}
// ---------- start screen ----------
const picture = hero($('hero')); let starting = false, hasWork = false;
const memory = (box, k, v) => { try { return v ? box.setItem(k, v) : box.getItem(k); } catch { return null; } };
function showStart() {
  starting = true; document.body.classList.add('starting'); $('start').inert = false; $('sheetbox').close(); drawStart(); picture.run(); requestAnimationFrame(() => $('start').classList.add('in')); $('startBtns').querySelector('button')?.focus({ focusVisible: false });
}
function enter() {
  if (!starting) return; starting = false; hasWork = true; memory(sessionStorage, 'openlumens-started', '1'); $('start').inert = true; $('start').classList.remove('in'); document.body.classList.remove('starting'); layout();
  setTimeout(() => { if (!starting) picture.stop(); }, 700); if (!calm.matches) document.querySelectorAll('body>.panel,#top,#stage').forEach((e, i) => e.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 520, delay: 90+i*45, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'backwards' }));
}
const firstTime = () => { if (!memory(localStorage, 'openlumens-guide')) setTimeout(startGuide, 650); };
function newProject() {
  const f = fresh(), had = hasWork && (S.surfaces.length || S.scenes.length); S.surfaces = f.surfaces; S.scenes = []; scene = ''; sel = S.surfaces[0].id; pt = -1; meshEdit = masterEdit = false; commit(); enter(); firstTime();
  if (had) toast('New project. Your pictures are still in the list.', { action: ['Bring the old one back', undo], ms: 7000 });
}
function drawStart() {
  const n = (k, one) => k ? `${k} ${one}${k > 1 ? 's' : ''}` : '', parts = [n(S.surfaces.length, 'shape'), n(S.scenes.length, 'scene')].filter(Boolean).join(', ');
  sync($('startBtns'), [hasWork && btn('Continue', enter, { className: 'main' }), btn('New project', newProject, { className: hasWork ? '' : 'main' }), btn('Open a file', openProject)]);
  $('lastwork').textContent = hasWork && parts ? `Your last project has ${parts}.` : '';
  if (!$('kit').firstChild) $('kit').append(h('h2', {}, 'Start from a layout'), h('div', {}, LAYOUTS.filter(x => x.shapes.length).map(x => { const b = h('button', { type: 'button', title: x.note, onclick: () => { useLayout(x); enter(); firstTime(); } }); b.innerHTML = preview(x); b.append(h('span', {}, x.name)); return b; })));
  const two = screen.isExtended; $('found').className = two ? 'yes' : ''; $('found').textContent = two == null ? '' : two ? 'Second screen connected' : 'No projector connected';
}
$('startBrand').append(...[...$('home').childNodes].map(n => n.cloneNode(true))); $('home').onclick = showStart;
screen.addEventListener?.('change', () => { if (starting) drawStart(); });

const PUBLIC = 'https://clickstoggled.github.io/openlumens/';
async function phoneSheet() {
  const at = /^(localhost|127\.)/.test(location.hostname) ? PUBLIC : new URL('.', location.href).href, qr = h('div', { id: 'qr' }, h('p', { className: 'note' }, 'Getting ready…')), who = h('p', { className: 'note', id: 'who' }, '');
  sheet('Phone remote', [note('Scan this with your phone camera to change scenes, dim the light or black out the picture from anywhere in the room.'), qr, who, note('Both devices need internet to find each other. Only button presses and small scene pictures are sent, never your files.'), row(btn('Turn off remote', () => { remote.stop(); $('sheetbox').close(); renderUI(); }, { icon: 'stop' }))]);
  try { const id = await remote.start(); qr.replaceChildren(remote.code(`${at}remote.html#${id}`)); showWho(); } catch { qr.replaceChildren(note('The phone remote could not start. Check your internet connection, then open this window again.')); }
}
const showWho = () => { const e = $('who'); if (e) e.textContent = remote.count() ? `${remote.count()} phone${remote.count() > 1 ? 's' : ''} connected.` : 'Waiting for a phone.'; };
const remote = makeRemote({
  change: () => { showWho(); renderUI(); if (remote.count()) toast('Phone connected.', { ms: 2000 }); },
  command: (c, v) => {
    if (c === 'scene') playScene(S.scenes.find(x => x.id === v)); else if (c === 'step' && S.scenes.length) { const i = S.scenes.findIndex(x => x.id === scene), n = S.scenes.length; playScene(S.scenes[i < 0 ? 0 : (i+(v < 0 ? n-1 : 1))%n]); }
    else if (c === 'dark') setDark(!!v); else if (c === 'bright' && Number.isFinite(v)) { S.bright = clamp(v, 0, 1); touch(); clearTimeout(remote.t); remote.t = setTimeout(() => commit(), 300); }
    else if (c === 'pause') { for (const m of S.media) if (m.type === 'video') { m.paused = !!v; M.applyVideo(m); } commit(); }
  },
});
function tellPhones() { if (!remote.count()) return; const vids = S.media.filter(m => m.type === 'video'); remote.send({ scenes: S.scenes.map(x => ({ id: x.id, name: x.name, thumb: x.thumb })), scene, dark, bright: S.bright, live: !!live(), video: vids.length > 0, paused: vids.length > 0 && vids.every(m => m.paused) }); }

// ---------- first-time guide ----------
const GUIDE = [
  ['Connect the projector', 'Plug it in, press Windows + P and choose Extend. Then start projecting.', () => !live() ? ['Start projecting', goLive, 'beam'] : out.fixed && !out.full() ? ['Fill the projector', () => out.fill(), 'expand'] : null, '#outputBar', 'live'],
  ['Focus the lens', 'Show the focus grid, then turn the ring on your projector until the lines are sharp.', () => [grid ? 'Lines are sharp' : 'Show focus grid', () => { if (grid) { grid = false; next(); } else { grid = true; } renderUI(); }, grid ? 'check' : 'grid'], null, null],
  ['Fit the shape', 'Drag the four corners of the shape onto the real object. Look at the object, not at this screen.', () => null, '#stage', 'moved'],
  ['Choose a picture', 'Pick anything on the left. It goes straight into the shape.', () => null, '#library', 'picked'],
  ['Ready to go', 'Add a shape for each side of the object. Save looks you like as scenes and play them with keys 1 to 9.', () => ['Done', endGuide, 'check'], null, null]];
function startGuide() { step = 0; if (!S.surfaces.length) addShape('quad'); if (!cur()) sel = S.surfaces[0].id; renderUI(); }
function endGuide() { step = -1; grid = false; try { localStorage.setItem('openlumens-guide', 'done'); } catch {} renderUI(); }
function next() { step++; grid = false; if (step === 2 && !cur()) sel = S.surfaces[0]?.id || null; }
function guideDid(what) { if (step >= 0 && GUIDE[step][4] === what) { next(); setTimeout(renderUI); } }
function drawGuide() {
  const e = $('guide'), on = step >= 0; if (on !== e.classList.contains('show')) layout(); e.classList.toggle('show', on); e.inert = !on; document.querySelectorAll('.spot').forEach(x => x.classList.remove('spot')); if (!on) return;
  const [t, text, act, spot] = GUIDE[step], a = act(); if (spot) document.querySelector(spot).classList.add('spot');
  sync(e, [h('div', { className: 'say' }, h('div', { className: 'steps', style: `--at:${(step+1)/GUIDE.length}` }), h('h2', {}, t, h('small', {}, `${step+1} of ${GUIDE.length}`)), h('p', {}, text)), row(a && btn(a[0], a[1], { icon: a[2], className: a[1] === goLive ? 'go' : 'on' }), step < GUIDE.length-1 && btn(step ? 'Skip' : 'No projector yet', () => { next(); renderUI(); }), step < GUIDE.length-1 && btn('Close guide', endGuide, { className: 'plain' }))]);
}

// ---------- keys, files, start ----------
function keys(e) {
  const t = e.target, typing = t.matches?.('input:not([type=range]):not([type=checkbox]):not([readonly]),textarea,select'), k = e.key.toLowerCase(), s = cur();
  if (e.ctrlKey || e.metaKey) { const f = { z: e.shiftKey ? redo : undo, y: redo, d: duplicate, s: saveFile, o: () => { $('pick').accept = '.openlumens,.openmapper,.pahana'; $('pick').click(); } }[k]; if (f && !(typing && 'zy'.includes(k))) { e.preventDefault(); f(); } return; }
  if (typing || $('sheetbox').open || starting) return;
  if (tool) { if (k === 'enter') { e.preventDefault(); finishDraft(); } if (k === 'escape') setTool(tool); if (k === 'backspace') draft.pts.pop(); return; }
  const mv = { arrowleft: [-1,0], arrowright: [1,0], arrowup: [0,-1], arrowdown: [0,1] }[k];
  if (mv && t.type !== 'range' && (s || masterEdit) && (!s?.locked || masterEdit)) { e.preventDefault(); const n = e.shiftKey ? 10 : 1, d = [mv[0]*n/S.w, mv[1]*n/S.h]; if (pt >= 0) { const p = handles(s)[pt]; setHandle(s, pt, [p[0]+d[0], p[1]+d[1]]); } else if (!masterEdit) movePts(s, p => [p[0]+d[0], p[1]+d[1]]); clearTimeout(keys.t); keys.t = setTimeout(() => commit(false), 400); return; }
  if (k === 'tab' && (t === $('over') || t.ownerDocument !== document) && (s || masterEdit)) { e.preventDefault(); const n = handles(s).length; pt = (pt+(e.shiftKey ? n-1 : 1)+(pt < 0 && e.shiftKey ? 1 : 0))%n; shownAt = performance.now(); drawTools(); return; }
  if (k === 'delete' || k === 'backspace') { if (s && pt >= 0 && (s.type === 'poly' || s.type === 'mask') && s.pts.length > 3 && !s.locked) { s.pts.splice(pt, 1); pt = -1; commit(); } else if (s && !s.locked && pt < 0) removeShape(); return; }
  if (k === 'g') { grid = !grid; renderUI(); } else if (k === 'b') setDark(!dark); else if (k === 'escape' && t.ownerDocument === document) { masterEdit = false; select(null); } else if (k >= '1' && k <= '9') playScene(S.scenes[k-1]);
}
addEventListener('keydown', keys);
$('pick').onchange = async e => {
  const files = [...e.target.files], ref = e.target.dataset.ref; e.target.value = ''; delete e.target.dataset.ref; if (!files.length) return;
  if (ref) { await M.store.put('files', 'ref', files[0]); S.ref = uid(); await showRef(); return commit(); } importFiles(files);
};
$('pick').addEventListener('cancel', e => { delete e.target.dataset.ref; });
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); const p = toStage(e); over = e.target === $('over') ? hitShape(p)?.id || '' : ''; });
addEventListener('dragleave', e => { if (!e.relatedTarget) { document.body.classList.remove('drop'); over = ''; } });
addEventListener('drop', e => {
  e.preventDefault(); document.body.classList.remove('drop'); over = ''; const onStage = e.target === $('over'), t = onStage ? hitShape(toStage(e)) : null, shape = t && t.type !== 'mask' ? t : null, id = e.dataTransfer.getData('text/openlumens');
  if (id) { if (!onStage) return; if (shape) { shape.look.media = id; shape.look.crop = [0,0,1,1]; sel = shape.id; commit(); } else { sel = null; const s = addShape('quad', null, id), p = toStage(e), c = G.centre(s.pts); movePts(s, q => [q[0]+p[0]-c[0], q[1]+p[1]-c[1]]); commit(); } }
  else if (e.dataTransfer.files.length) { if (![...e.dataTransfer.files].some(f => /\.(openlumens|openmapper|pahana)$/i.test(f.name))) enter(); if (onStage && !shape) sel = null; importFiles([...e.dataTransfer.files], shape); }
});
addEventListener('error', e => console.error('OpenLumens', e.message));

(async () => {
  let saved = null; try { saved = await M.store.get('kv', 'project'); } catch {}
  if (saved) try { const o = JSON.parse(saved); if (o.surfaces && o.media) S = { ...fresh(), ...o }; } catch {}
  for (const e of EFFECTS) if (!S.media.some(m => m.id === 'fx-' + e.id)) S.media.push({ id: 'fx-' + e.id, type: 'fx', fx: e.id, name: e.name, a: e.a, b: e.b, speed: 1, scale: 1 });
  remap(); touch(); last = JSON.stringify(S); S.media.forEach(m => M.start(m, mediaChanged)); layout(); showRef();
  sel = saved ? null : S.surfaces[0]?.id; renderUI(); requestAnimationFrame(frame); hasWork = !!saved; if (saved) memory(localStorage, 'openlumens-guide', 'done');
  if (memory(sessionStorage, 'openlumens-started')) { document.body.classList.remove('starting'); $('start').inert = true; layout(); } else showStart();
  try { const keep = new Set([...S.media.map(m => m.id), 'ref']); for (const k of await M.store.keys('files')) if (!keep.has(k)) M.store.del('files', k); } catch {}
  navigator.storage?.persist?.(); if ((await navigator.permissions?.query({ name: 'window-management' }).catch(() => null))?.state === 'granted') { await findScreens(); renderUI(); }
})();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
window.openlumens = { remote, picture, GUIDE, get S() { return S; }, get out() { return out; }, renderers, restore, M };
