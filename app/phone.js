// The phone side of the remote. The computer's long random name is in the address after the #.
const $ = id => document.getElementById(id), host = location.hash.slice(1); let link = null, peer = null, now = {}, holding = false, again;
const say = t => { $('say').textContent = t; }, ok = v => document.body.classList.toggle('ok', v);
const send = (c, v) => { if (link?.open) link.send({ c, v }); navigator.vibrate?.(12); };
function retry(t) { ok(false); say(t); clearTimeout(again); again = setTimeout(connect, 2500); }
function connect() {
  if (!/^openlumens-[0-9a-f]{32}$/.test(host)) return say('Scan the code on the computer again.');
  peer?.destroy(); const p = peer = new Peer({ debug: 0 }); const mine = f => x => { if (peer === p) f(x); };
  p.on('open', mine(() => { link = p.connect(host, { reliable: true }); link.on('open', mine(() => { ok(true); say('Connected'); })); link.on('data', mine(draw)); link.on('close', mine(() => retry('Connecting again…'))); }));
  p.on('error', mine(e => retry(e.type === 'peer-unavailable' ? 'Open “Phone remote” on the computer.' : 'Connecting again…')));
}
function draw(s) {
  if (!s || !Array.isArray(s.scenes)) return; now = s; say(s.live ? 'Projecting' : 'Connected');
  $('list').replaceChildren(...(s.scenes.length ? s.scenes.map(x => { const b = document.createElement('button'), t = document.createElement('span'); t.textContent = x.name; if (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x.thumb)) b.style.backgroundImage = `url(${x.thumb})`; b.className = x.id === s.scene ? 'now' : ''; b.append(t); b.onclick = () => send('scene', x.id); return b; }) : [Object.assign(document.createElement('p'), { textContent: 'Save a scene on the computer and it appears here.' })]));
  $('steps').hidden = s.scenes.length < 2; $('steps').style.display = s.scenes.length < 2 ? 'none' : ''; $('dark').setAttribute('aria-pressed', !!s.dark); $('pause').hidden = !s.video; $('pause').textContent = s.paused ? 'Play video' : 'Pause video';
  if (!holding) { $('bright').value = s.bright; $('bright').style.setProperty('--p', s.bright*100); }
}
$('dark').onclick = () => send('dark', !now.dark); $('pause').onclick = () => send('pause', !now.paused); $('prev').onclick = () => send('step', -1); $('next').onclick = () => send('step', 1);
let last = 0; $('bright').oninput = e => { holding = true; e.target.style.setProperty('--p', e.target.value*100); if (Date.now()-last > 60) { last = Date.now(); if (link?.open) link.send({ c: 'bright', v: +e.target.value }); } }; $('bright').onchange = e => { send('bright', +e.target.value); setTimeout(() => { holding = false; }, 600); };
addEventListener('hashchange', () => location.reload());
document.addEventListener('visibilitychange', () => { if (!document.hidden && !link?.open) connect(); }); connect();
