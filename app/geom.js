// Shape maths: perspective, mesh bending, outlines and hit tests. Points are 0..1 of the projector picture.
export const IDENT = [[0,0],[1,0],[1,1],[0,1]];

export function homography(q) {
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]] = q;
  const ax = x1-x2, bx = x3-x2, sx = x0-x1+x2-x3, ay = y1-y2, by = y3-y2, sy = y0-y1+y2-y3;
  const det = ax*by - bx*ay;
  if (Math.abs(det) < 1e-9) return null;
  const g = (sx*by - bx*sy)/det, h = (ax*sy - sx*ay)/det;
  if (1+g <= .01 || 1+h <= .01 || 1+g+h <= .01) return null; // corners crossed or folded
  return [x1-x0+g*x1, x3-x0+h*x3, x0, y1-y0+g*y1, y3-y0+h*y3, y0, g, h, 1];
}
export function invert(m) {
  const [a,b,c,d,e,f,g,h,i] = m, A = e*i-f*h, B = f*g-d*i, C = d*h-e*g, det = a*A+b*B+c*C;
  return [A, c*h-b*i, b*f-c*e, B, a*i-c*g, c*d-a*f, C, b*g-a*h, a*e-b*d].map(v => v/det);
}
export function apply(m, x, y) {
  const w = m[6]*x+m[7]*y+m[8];
  return [(m[0]*x+m[1]*y+m[2])/w, (m[3]*x+m[4]*y+m[5])/w, w];
}
// Maps a square onto four corners. Falls back to a plain stretch when the corners are folded.
export function mapper(q) {
  const m = homography(q);
  if (m) { const inv = invert(m); return { flat: true, to: (u,v) => apply(m,u,v), from: (x,y) => apply(inv,x,y).slice(0,2) }; }
  const to = (u,v) => [0,1].map(k => q[0][k]*(1-u)*(1-v)+q[1][k]*u*(1-v)+q[2][k]*u*v+q[3][k]*(1-u)*v).concat(1);
  const from = (x,y) => {
    let u = .5, v = .5;
    for (let n = 0; n < 12; n++) {
      const p = to(u,v), e = 1e-3, pu = to(u+e,v), pv = to(u,v+e);
      const a = (pu[0]-p[0])/e, b = (pv[0]-p[0])/e, c = (pu[1]-p[1])/e, d = (pv[1]-p[1])/e, det = a*d-b*c;
      if (Math.abs(det) < 1e-9) break;
      const rx = x-p[0], ry = y-p[1];
      u += (rx*d-b*ry)/det; v += (a*ry-rx*c)/det;
    }
    return [u,v];
  };
  return { flat: false, to, from };
}

export function newMesh(c, r) {
  const pts = [];
  for (let j = 0; j <= r; j++) for (let i = 0; i <= c; i++) pts.push([i/c, j/r]);
  return { c, r, pts, smooth: true };
}
const cr = (a,b,c,d,t) => .5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t*t*t);
export function meshAt(mesh, u, v) {
  const { c, r, pts, smooth } = mesh;
  const get = (i,j) => {
    if (i < 0) { const a = get(0,j), b = get(1,j); return [2*a[0]-b[0], 2*a[1]-b[1]]; }
    if (i > c) { const a = get(c,j), b = get(c-1,j); return [2*a[0]-b[0], 2*a[1]-b[1]]; }
    if (j < 0) { const a = get(i,0), b = get(i,1); return [2*a[0]-b[0], 2*a[1]-b[1]]; }
    if (j > r) { const a = get(i,r), b = get(i,r-1); return [2*a[0]-b[0], 2*a[1]-b[1]]; }
    return pts[j*(c+1)+i];
  };
  const i = Math.min(c-1, Math.floor(u*c)), j = Math.min(r-1, Math.floor(v*r)), s = u*c-i, t = v*r-j;
  return [0,1].map(k => {
    if (!smooth) {
      const a = get(i,j)[k], b = get(i+1,j)[k], d = get(i,j+1)[k], e = get(i+1,j+1)[k];
      return (a*(1-s)+b*s)*(1-t)+(d*(1-s)+e*s)*t;
    }
    const row = n => cr(get(i-1,n)[k], get(i,n)[k], get(i+1,n)[k], get(i+2,n)[k], s);
    return cr(row(j-1), row(j), row(j+1), row(j+2), t);
  });
}
// Changing the number of bend points keeps the shape that is already there.
export function resampleMesh(old, c, r) {
  const m = newMesh(c, r);
  if (old) { m.smooth = old.smooth; m.pts = m.pts.map(([u,v]) => meshAt(old, u, v)); }
  return m;
}

const isBox = s => s.type === 'quad' || s.type === 'circle';
export function worldPts(s, M) { return s.pts.map(p => apply(M, p[0], p[1]).slice(0,2)); }
export function curve(pts, smooth) {
  if (!smooth || pts.length < 3) return pts;
  const n = pts.length, k = Math.max(1, Math.min(8, Math.floor(128/n))), out = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++)
    out.push([0,1].map(a => cr(pts[(i+n-1)%n][a], pts[i][a], pts[(i+1)%n][a], pts[(i+2)%n][a], j/k)));
  return out;
}
export function outline(s, M) {
  const w = worldPts(s, M);
  if (!isBox(s)) return curve(w, s.smooth);
  if (s.type === 'quad' && !s.mesh) return w;
  const map = mapper(w), uv = [], N = 48;
  if (s.type === 'circle') for (let i = 0; i < N; i++) { const a = i/N*Math.PI*2; uv.push([.5+.5*Math.cos(a), .5+.5*Math.sin(a)]); }
  else for (let e = 0; e < 4; e++) for (let i = 0; i < 16; i++) { const t = i/16; uv.push([[t,0],[1,t],[1-t,1],[0,1-t]][e]); }
  return uv.map(([u,v]) => { const p = s.mesh ? meshAt(s.mesh,u,v) : [u,v]; return map.to(p[0],p[1]).slice(0,2); });
}
export function meshLines(s, M) {
  const map = mapper(worldPts(s, M)), { c, r } = s.mesh, out = [], N = 24;
  const at = (u,v) => { const p = meshAt(s.mesh,u,v); return map.to(p[0],p[1]).slice(0,2); };
  for (let i = 0; i <= c; i++) out.push(Array.from({length:N+1}, (_,k) => at(i/c, k/N)));
  for (let j = 0; j <= r; j++) out.push(Array.from({length:N+1}, (_,k) => at(k/N, j/r)));
  return out;
}
export function meshHandles(s, M) {
  const map = mapper(worldPts(s, M));
  return s.mesh.pts.map(p => map.to(p[0],p[1]).slice(0,2));
}
export function inside(poly, x, y) {
  let c = false;
  for (let i = 0, j = poly.length-1; i < poly.length; j = i++) {
    const [xi,yi] = poly[i], [xj,yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < (xj-xi)*(y-yi)/(yj-yi)+xi) c = !c;
  }
  return c;
}
export function bbox(pts) {
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x = Math.min(...xs), y = Math.min(...ys);
  return [x, y, Math.max(...xs)-x, Math.max(...ys)-y];
}
export const centre = pts => { const b = bbox(pts); return [b[0]+b[2]/2, b[1]+b[3]/2]; };

// Triangles for the graphics card: x, y, w, u, v per corner.
export function triangles(s, M) {
  const map = mapper(worldPts(s, M)), out = [];
  const cu = s.mesh ? Math.min(64, s.mesh.c*10) : map.flat ? 1 : 24, cv = s.mesh ? Math.min(64, s.mesh.r*10) : map.flat ? 1 : 24;
  const grid = [];
  for (let j = 0; j <= cv; j++) for (let i = 0; i <= cu; i++) {
    const u = i/cu, v = j/cv, p = s.mesh ? meshAt(s.mesh,u,v) : [u,v], q = map.to(p[0],p[1]);
    grid.push([q[0], q[1], Math.max(.01, q[2]), u, v]);
  }
  for (let j = 0; j < cv; j++) for (let i = 0; i < cu; i++) {
    const a = j*(cu+1)+i, b = a+1, c = a+cu+1, d = c+1;
    for (const k of [a,b,c,b,d,c]) out.push(...grid[k]);
  }
  return new Float32Array(out);
}
