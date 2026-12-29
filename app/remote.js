// Lets a phone press the buttons. The two find each other through the free PeerJS service, then talk directly.
import qrcode from './qrcode.js';
const load = () => window.Peer ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'peerjs.js'; s.onload = ok; s.onerror = () => { s.remove(); no(); }; document.head.append(s); });
export function makeRemote({ change, command }) {
  let peer = null, id = '', starting = null; const phones = new Set();
  const stop = () => { for (const c of phones) c.close(); phones.clear(); peer?.destroy(); peer = null; id = ''; starting = null; };
  const start = () => starting ||= (async () => {
    await load(); id = 'openlumens-' + [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); // the long random name in the QR code is the key
    const p = peer = new window.Peer(id, { debug: 0 });
    p.on('connection', c => {
      if (phones.size >= 8) return c.close();
      c.on('open', () => { phones.add(c); change(); }); const gone = () => { if (phones.delete(c)) change(); }; c.on('close', gone); c.on('error', gone);
      c.on('data', d => { if (d && typeof d === 'object' && typeof d.c === 'string') command(d.c, d.v); });
    });
    p.on('disconnected', () => { if (peer === p && !p.destroyed) setTimeout(() => { if (peer === p && p.disconnected && !p.destroyed) p.reconnect(); }, 2000); });
    await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('late')), 12000); p.on('open', () => { clearTimeout(t); ok(); }); p.on('error', e => { clearTimeout(t); no(e); }); }); return id;
  })().catch(e => { stop(); throw e; });
  return { start, stop, count: () => phones.size, send: x => { for (const c of phones) if (c.open) c.send(x); },
    code(url) { const q = qrcode(0, 'M'); q.addData(url); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x+4} ${y+4}h1v1h-1z`;
      const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 ${n+8} ${n+8}" role="img" aria-label="Code for your phone camera"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`; const s = t.content.firstChild; s.dataset.url = url; return s; } };
}
