// Files, cameras, windows and words, each turned into a picture the graphics card can use.
const DB = new Promise((ok, no) => {
  const r = indexedDB.open('openlumens', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('files'); r.result.createObjectStore('kv'); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const run = async (store, mode, f) => { const db = await DB; return new Promise((ok, no) => { const t = db.transaction(store, mode), q = f(t.objectStore(store)); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); }); };
export const store = {
  get: (s, k) => run(s, 'readonly', o => o.get(k)), put: (s, k, v) => run(s, 'readwrite', o => o.put(v, k)),
  del: (s, k) => run(s, 'readwrite', o => o.delete(k)), keys: s => run(s, 'readonly', o => o.getAllKeys()),
};

const live = new Map();
export const runtime = id => live.get(id);
export const allRuntimes = () => live;

function base() { return { ready: false, src: null, w: 16, h: 9, phase: 0, error: '', n: 0, version() { return this.n; } }; }
function videoRt(v) {
  const r = base(); r.src = v; r.video = v;
  r.version = () => v.srcObject ? performance.now() : v.currentTime;
  const size = () => { if (v.videoWidth) { r.w = v.videoWidth; r.h = v.videoHeight; } };
  v.addEventListener('resize', size); v.addEventListener('loadeddata', () => { size(); r.ready = true; r.changed?.(); });
  return r;
}
const mkVideo = () => { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.loop = true; v.preload = 'auto'; return v; };
export const applyVideo = m => { const v = live.get(m.id)?.video; if (!v || m.type !== 'video') return; v.playbackRate = m.speed; v.volume = m.volume; v.muted = m.volume === 0; v.loop = m.loop; m.paused ? v.pause() : v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); };

export async function start(m, changed, stream) {
  const old = live.get(m.id); if (old && !stream) return old;
  if (old) stop(m.id);
  let r;
  const fail = msg => { r.error = msg; r.ready = false; changed(m); };
  if (m.type === 'fx') { r = base(); r.ready = true; }
  else if (m.type === 'text' || m.type === 'test') {
    r = base(); r.src = document.createElement('canvas'); r.t0 = Date.now(); r.ready = true; r.key = null;
    live.set(m.id, r); m.type === 'test' ? testCard(r) : drawText(m, r, 0);
  } else if (m.type === 'image' || m.type === 'video') {
    r = m.type === 'video' ? videoRt(mkVideo()) : base(); r.changed = () => changed(m); live.set(m.id, r);
    const file = await store.get('files', m.id).catch(() => null);
    if (!file) { fail('This file is missing. Add it again.'); return r; }
    r.url = URL.createObjectURL(file);
    if (m.type === 'video') { r.video.onerror = () => fail('This video type cannot be played here. MP4 (H.264) and WebM work.'); r.video.src = r.url; applyVideo(m); }
    else {
      const im = new Image(); im.src = r.url;
      try {
        await im.decode(); let w = im.naturalWidth || 1024, h = im.naturalHeight || 1024; const k = Math.min(1, 4096/Math.max(w, h));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w*k)); c.height = Math.max(1, Math.round(h*k));
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        Object.assign(r, { src: c, w: c.width, h: c.height, ready: true, n: 1 }); changed(m);
      } catch { fail('This picture could not be opened.'); }
    }
  } else { // camera or screen
    r = videoRt(mkVideo()); r.changed = () => changed(m);
    if (!stream) { r.error = 'Click to connect again'; live.set(m.id, r); return r; }
    r.stream = stream; r.video.srcObject = stream; r.video.play().catch(() => {});
    stream.getVideoTracks()[0]?.addEventListener('ended', () => fail('Stopped. Click to connect again'));
  }
  live.set(m.id, r); return r;
}
export function stop(id) {
  const r = live.get(id); if (!r) return;
  r.stream?.getTracks().forEach(t => t.stop()); if (r.video) { r.video.pause(); r.video.onerror = null; r.video.removeAttribute('src'); r.video.srcObject = null; }
  if (r.url) URL.revokeObjectURL(r.url); live.delete(id);
}

export const SHAPES = { wide: [1600,900], banner: [2048,384], square: [1024,1024], tall: [720,1280] };
export const FONTS = { Clean: '"Segoe UI",sans-serif', Heavy: 'Impact,"Arial Black",sans-serif', Classic: 'Georgia,serif', Typewriter: 'Consolas,monospace', Handwriting: '"Segoe Print","Ink Free",cursive', 'සිංහල / தமிழ்': '"Nirmala UI","Iskoola Pota",sans-serif' };
const two = n => String(n).padStart(2, '0');
export function drawText(m, r, dt) {
  let text = m.text;
  if (m.kind === 'clock') { const d = new Date(); text = `${two(d.getHours())}:${two(d.getMinutes())}${m.seconds ? ':' + two(d.getSeconds()) : ''}`; }
  if (m.kind === 'countdown') { const s = Math.max(0, Math.ceil(m.minutes*60 - (Date.now()-r.t0)/1000)); text = s ? `${s >= 3600 ? Math.floor(s/3600) + ':' : ''}${two(Math.floor(s/60)%60)}:${two(s%60)}` : (m.text || '00:00'); }
  if (m.scroll) r.off = (r.off || 0) + dt*m.scroll*260;
  const key = JSON.stringify([text, m.font, m.colour, m.back, m.clear, m.shape, m.size, m.bold, m.glow, m.scroll ? r.off : 0]);
  if (key === r.key) return; r.key = key;
  const [W, H] = SHAPES[m.shape] || SHAPES.wide, c = r.src; if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
  const x = c.getContext('2d'); x.clearRect(0, 0, W, H); if (!m.clear) { x.fillStyle = m.back; x.fillRect(0, 0, W, H); }
  const lines = m.scroll ? [(text || ' ').replace(/\n+/g, '   ')] : (text || ' ').split('\n'), font = s => `${m.bold ? 700 : 400} ${s}px ${FONTS[m.font] || FONTS.Clean}`;
  x.font = font(100); let widest = 1; for (const l of lines) widest = Math.max(widest, x.measureText(l).width);
  let size = H*.8/(lines.length*1.18); if (!m.scroll) size = Math.min(size, W*.92/widest*100); size *= m.size;
  x.font = font(size); x.fillStyle = m.colour; x.textBaseline = 'middle'; x.textAlign = m.scroll ? 'left' : 'center';
  if (m.glow) { x.shadowColor = m.colour; x.shadowBlur = size*.35*m.glow; }
  lines.forEach((l, i) => {
    const y = H/2+(i-(lines.length-1)/2)*size*1.18;
    if (!m.scroll) return x.fillText(l, W/2, y);
    const w = x.measureText(l).width+size*1.5; let px = -(((r.off % w)+w) % w); for (; px < W; px += w) x.fillText(l, px, y);
  });
  Object.assign(r, { w: W, h: H }); r.n++;
}
function testCard(r) {
  const W = 1600, H = 900, c = r.src; c.width = W; c.height = H; const x = c.getContext('2d'), F = '"Hanken Grotesk","Segoe UI",sans-serif';
  const path = (col, w, f) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); f(); x.stroke(); };
  x.fillStyle = '#17181a'; x.fillRect(0, 0, W, H);
  path('#3a3c40', 2, () => { for (let i = 1; i < 16; i++) { x.moveTo(i*100, 0); x.lineTo(i*100, H); } for (let j = 1; j < 9; j++) { x.moveTo(0, j*100); x.lineTo(W, j*100); } });
  path('#8d8f94', 3, () => { x.moveTo(0, 0); x.lineTo(W, H); x.moveTo(W, 0); x.lineTo(0, H); x.moveTo(W/2, 0); x.lineTo(W/2, H); x.moveTo(0, H/2); x.lineTo(W, H/2); });
  path('#ffffff', 5, () => x.arc(W/2, H/2, 350, 0, 7));
  path('#ffffff', 10, () => x.rect(5, 5, W-10, H-10));
  path('#ffb340', 22, () => { const a = 11, b = 150; for (const [px, py, sx, sy] of [[0,0,1,1],[W,0,-1,1],[W,H,-1,-1],[0,H,1,-1]]) { x.moveTo(px+sx*b, py+sy*a); x.lineTo(px+sx*a, py+sy*a); x.lineTo(px+sx*a, py+sy*b); } });
  x.fillStyle = '#17181a'; x.fillRect(500, 362, 600, 176);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '650 92px ' + F; x.fillText('OpenLumens', W/2, 432, 560); x.fillStyle = '#b5b7bb'; x.font = '500 34px ' + F; x.fillText('Drag the corners to fit', W/2, 502, 560);
  ['#ffffff','#e5cf3c','#3cc4cf','#43ad4f','#c04bab','#cf3a34','#3454cf','#0a0a0b'].forEach((k, i) => { x.fillStyle = k; x.fillRect(560+i*60, 640, 60, 44); });
  x.fillStyle = '#fff'; x.font = '600 64px ' + F; [['1',100,102],['2',W-100,102],['3',W-100,H-94],['4',100,H-94]].forEach(([t, a, b]) => x.fillText(t, a, b));
  Object.assign(r, { w: W, h: H, n: (r.n || 0)+1 });
  if (!r.font) { r.font = true; document.fonts?.load('600 64px "Hanken Grotesk"').then(() => testCard(r)).catch(() => {}); }
}

// Sound: 16 bands and one smoothed bass level.
export const sound = { on: '', spec: new Float32Array(16), bass: 0, gain: 1 };
let ac, an, buf, str;
export async function listen(kind) {
  mute(); 
  str = kind === 'mic' ? await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } })
    : await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true, systemAudio: 'include' });
  if (!str.getAudioTracks().length) { mute(); throw new Error('No sound came through. Tick "share audio" in the window that opens.'); }
  ac = new AudioContext(); an = ac.createAnalyser(); an.fftSize = 1024; an.smoothingTimeConstant = .7; buf = new Uint8Array(an.frequencyBinCount);
  ac.createMediaStreamSource(new MediaStream(str.getAudioTracks())).connect(an); await ac.resume(); sound.on = kind;
}
export function mute() { str?.getTracks().forEach(t => t.stop()); ac?.close(); ac = an = str = null; sound.on = ''; sound.spec.fill(0); sound.bass = 0; }
export function hear() {
  if (!an) return; an.getByteFrequencyData(buf);
  for (let i = 0; i < 16; i++) { const a = Math.floor(1.38**i), b = Math.max(a+1, Math.floor(1.38**(i+1))); let s = 0; for (let k = a; k < b; k++) s += buf[k] || 0; sound.spec[i] = Math.min(1, s/(b-a)/255*sound.gain); }
  const b = (sound.spec[0]+sound.spec[1]+sound.spec[2]+sound.spec[3])/4; sound.bass = b > sound.bass ? b : sound.bass*.92+b*.08;
}
