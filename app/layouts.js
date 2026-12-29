// Ready-made starts. Every shape can be moved afterwards, so these only need to be roughly right.
const q = (name, pts, media, look = {}, extra = {}) => ({ type: 'quad', name, pts, media, look, ...extra });
const box = (x, y, w, h) => [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const [L, T, R, B] = [.26, .14, .74, .86], [l, t, r, b] = [.31, .23, .69, .77];
export const LAYOUTS = [
  { id: 'wall', name: 'Wall', note: 'One big picture', shapes: [q('Wall', box(.04,.05,.92,.9), 'fx-ink')] },
  { id: 'box', name: 'Box', note: 'Three sides you can see', shapes: [q('Left side', [[.3,.32],[.5,.43],[.5,.86],[.3,.7]], 'fx-neon'), q('Right side', [[.5,.43],[.7,.32],[.7,.7],[.5,.86]], 'fx-cells'), q('Top', [[.3,.32],[.5,.2],[.7,.32],[.5,.43]], 'fx-rings')] },
  { id: 'frame', name: 'Picture frame', note: 'A picture and its border', shapes: [q('Picture', box(l,t,r-l,b-t), 'fx-water'), q('Frame top', [[L,T],[R,T],[r,t],[l,t]], 'fx-glitter'), q('Frame right', [[r,t],[R,T],[R,B],[r,b]], 'fx-glitter'), q('Frame bottom', [[l,b],[r,b],[R,B],[L,B]], 'fx-glitter'), q('Frame left', [[L,T],[l,t],[l,b],[L,B]], 'fx-glitter')] },
  { id: 'window', name: 'Window', note: 'One picture over four panes', shapes: [0,1,2,3].map(i => q(`Pane ${i+1}`, box(.27+(i%2)*.24, .12+(i>>1)*.39, .22, .36), 'fx-cells', { crop: [(i%2)*.5, (i>>1)*.5, .5, .5] })) },
  { id: 'panels', name: 'Three panels', note: 'One picture over three boards', shapes: [0,1,2].map(i => q(`Panel ${i+1}`, box(.14+i*.25, .14, .22, .72), 'fx-waves', { crop: [i/3, 0, 1/3, 1] })) },
  { id: 'stage', name: 'Stage', note: 'Backdrop, two wings and a banner', shapes: [q('Backdrop', box(.24,.1,.52,.58), 'fx-stars'), q('Left wing', [[.06,.02],[.21,.1],[.21,.68],[.06,.8]], 'fx-neon'), q('Right wing', [[.79,.1],[.94,.02],[.94,.8],[.79,.68]], 'fx-neon', { flipX: true }), q('Banner', box(.2,.78,.6,.14), 'banner')] },
  { id: 'steps', name: 'Steps', note: 'Light running up the stairs', shapes: [0,1,2,3,4].map(i => { const w = .3+i*.1, y = .16+i*.145; return q(`Step ${i+1}`, box(.5-w/2, y, w, .1), 'fx-sweep', { tint: ['#ffd166','#ffb347','#ff8c5a','#f76c8a','#c77dff'][i] }); }) },
  { id: 'round', name: 'Round object', note: 'A plate, drum or clock', shapes: [{ type: 'circle', name: 'Circle', pts: box(.325,.19,.35,.622), media: 'fx-spiral', look: {} }] },
  { id: 'blank', name: 'Empty', note: 'Start from nothing', shapes: [] },
];
export const preview = x => `<svg viewBox="0 0 160 90" aria-hidden="true">${x.shapes.map((s, i) => s.type === 'circle' ? `<ellipse class="p${i%4}" cx="${(s.pts[0][0]+s.pts[1][0])*80}" cy="${(s.pts[0][1]+s.pts[2][1])*45}" rx="${(s.pts[1][0]-s.pts[0][0])*80}" ry="${(s.pts[2][1]-s.pts[0][1])*45}"/>` : `<polygon class="p${i%4}" points="${s.pts.map(p => `${(p[0]*160).toFixed(1)},${(p[1]*90).toFixed(1)}`).join(' ')}"/>`).join('') || '<rect class="none" x="45" y="22" width="70" height="46" rx="6"/>'}</svg>`;
