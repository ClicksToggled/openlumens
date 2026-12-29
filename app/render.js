import { triangles, worldPts, curve, bbox, homography } from './geom.js';
import { EFFECTS, fragment } from './effects.js';

const VS = `#version 300 es
layout(location=0) in vec3 a; layout(location=1) in vec2 b; out vec2 st;
void main(){st=b;gl_Position=vec4((a.x*2.-1.)*a.z,(1.-a.y*2.)*a.z,0,a.z);}`;
const FULL = `#version 300 es
out vec2 uv;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;uv=p;gl_Position=vec4(p*2.-1.,0,1);}`;
const MIX = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D X,Y;uniform float t;void main(){o=mix(texture(X,uv),texture(Y,uv),t);}`;
const FS = `#version 300 es
precision highp float;
in vec2 st;out vec4 o;uniform sampler2D tex;
uniform int shape,nP,fx,wrap;uniform vec2 P[128];uniform vec4 box,crop;uniform vec2 scroll,fit,flip,px;
uniform float rot,opa,fea,bri,con,sat,hue,amt,time,zoom,inv,neg,gain;uniform vec3 tint;
float poly(vec2 p){float d=1e9;bool c=false;for(int i=0;i<nP;i++){vec2 a=P[i],b=P[(i+1)%nP],e=b-a,w=p-a;
 float l=dot(e,e);vec2 q=w-e*clamp(l>0.?dot(w,e)/l:0.,0.,1.);d=min(d,dot(q,q));
 if((a.y>p.y)!=(b.y>p.y)&&p.x<e.x*(p.y-a.y)/e.y+a.x)c=!c;}return sqrt(d)*(c?1.:-1.);}
vec4 pick(vec2 u,vec2 dx,vec2 dy){vec2 q=u;if(wrap==1)q=fract(q);else if(any(lessThan(q,vec2(0)))||any(greaterThan(q,vec2(1))))return vec4(0);
 q=crop.xy+q*crop.zw;return textureGrad(tex,q,dx*crop.zw,dy*crop.zw);}
void main(){
 float al=1.;
 if(shape>=2){float d=poly(box.xy+st*box.zw);float f=max(fea,1.);
  al=shape==3?smoothstep(-f*.5,f*.5,d):(fea>0.?smoothstep(0.,f,d):clamp(d+.5,0.,1.));
  if(shape==3){if(inv>.5)al=1.-al;o=vec4(0,0,0,al*opa);return;}
 }else if(shape==1){float d=.5-length(st-.5);float w=fwidth(d);al=fea>0.?smoothstep(0.,fea,d):clamp(d/w+.5,0.,1.);}
 else if(fea>0.){vec2 e=min(st,1.-st);al=smoothstep(0.,fea,e.x)*smoothstep(0.,fea,e.y);}
 vec2 u=(st-.5)*flip;float c=cos(rot),s=sin(rot);u=mat2(c,s,-s,c)*u;u=u*fit/zoom+.5;
 if(fx==1)u=.5-abs(u-.5)*vec2(1,0)+vec2(0,u.y-.5);
 if(fx==2){vec2 q=u-.5;float n=floor(3.+amt*9.),a=atan(q.y,q.x)+time*.15,k=6.2831853/n;a=abs(mod(a,k)-k*.5);u=.5+length(q)*vec2(cos(a),sin(a));}
 if(fx==3){float n=mix(160.,8.,sqrt(amt));u=(floor(u*n)+.5)/n;}
 if(fx==4)u+=amt*.08*vec2(sin(u.y*14.+time*2.),cos(u.x*14.+time*1.7));
 u+=scroll;vec2 dx=dFdx(st)*fit/zoom,dy=dFdy(st)*fit/zoom;
 vec4 t=pick(u,dx,dy);
 if(fx==5){float k=amt*.05;t.r=pick(u+vec2(k,0),dx,dy).r;t.b=pick(u-vec2(k,0),dx,dy).b;}
 if(fx==6){vec2 e=mix(.001,.006,amt)*vec2(1,1.6);vec3 gx=pick(u+vec2(e.x,0),dx,dy).rgb-pick(u-vec2(e.x,0),dx,dy).rgb,gy=pick(u+vec2(0,e.y),dx,dy).rgb-pick(u-vec2(0,e.y),dx,dy).rgb;t.rgb=sqrt(gx*gx+gy*gy)*2.;}
 if(fx==7){float n=floor(mix(9.,2.,amt));t.rgb=floor(t.rgb*n+.5)/n;}
 vec3 r=t.rgb;if(neg>.5)r=1.-r;
 r=(r-.5)*con+.5;float g=dot(r,vec3(.2126,.7152,.0722));r=mix(vec3(g),r,sat);
 if(hue!=0.){vec3 k=vec3(.57735);r=r*cos(hue)+cross(k,r)*sin(hue)+k*dot(k,r)*(1.-cos(hue));}
 r=clamp(r*bri*tint,0.,1.);float a=t.a*al*opa;o=vec4(r*a*gain,a);
}`;
export const FX = [['none','None'],['mirror','Mirror'],['kaleido','Kaleidoscope'],['pixel','Big pixels'],['wave','Wobble'],['split','Colour split'],['edge','Edges only'],['poster','Poster']];
const rgb = h => [1,3,5].map(i => parseInt(h.slice(i,i+2),16)/255);

export class Renderer {
  constructor(canvas, genW = 1280, genH = 720) {
    this.canvas = canvas; this.genW = genW; this.genH = genH;
    this.gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });
    if (!this.gl) throw new Error('This computer could not start its 3D graphics (WebGL 2).');
    this.lost = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; });
    canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.init(); });
    this.init();
  }
  init() {
    const gl = this.gl;
    this.tex = new Map(); this.gen = new Map(); this.progs = new Map(); this.geo = new Map(); this.fades = [];
    this.main = this.program(VS, FS); this.mix = this.program(FULL, MIX);
    this.empty = gl.createVertexArray();
    this.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
  }
  program(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error('Shader: ' + gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error('Link: ' + gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  target(w, h) {
    const gl = this.gl, tex = gl.createTexture(), fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.params(false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h };
  }
  params(mip) {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
  }
  // Returns the picture of one media item as a texture, or null when it is not ready.
  texture(m, rt, env) {
    const gl = this.gl;
    if (m.type === 'fx') {
            const back = this.now; let g = this.gen.get(m.id); if (!g) this.gen.set(m.id, g = this.target(this.genW, this.genH));
      if (g.stamp === env.stamp) return g.tex;
      g.stamp = env.stamp;
      let pr = this.progs.get(m.fx);
      if (!pr) this.progs.set(m.fx, pr = this.program(FULL, fragment(EFFECTS.find(e => e.id === m.fx))));
      gl.bindFramebuffer(gl.FRAMEBUFFER, g.fbo); gl.viewport(0, 0, g.w, g.h); gl.disable(gl.BLEND);
      gl.useProgram(pr.p); gl.bindVertexArray(this.empty);
      gl.uniform1f(pr.u.T, rt.phase || 0); gl.uniform1f(pr.u.S, m.scale); gl.uniform1f(pr.u.AS, g.w/g.h); gl.uniform1f(pr.u.BASS, env.bass);
      gl.uniform3fv(pr.u.A, rgb(m.a)); gl.uniform3fv(pr.u.B, rgb(m.b)); if (pr.u.SP) gl.uniform1fv(pr.u.SP, env.spec);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      this.onto(back);
      return g.tex;
    }
    if (!rt.ready || !rt.src) return null;
    let t = this.tex.get(m.id);
    const ver = rt.version();
    if (!t || t.src !== rt.src) { t = { tex: t ? t.tex : gl.createTexture(), src: rt.src, ver: null }; this.tex.set(m.id, t); }
    if (t.ver !== ver) {
      gl.bindTexture(gl.TEXTURE_2D, t.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, rt.src);
      const mip = m.type === 'image' || m.type === 'test'; this.params(mip); if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      t.ver = ver;
    }
    return t.tex;
  }
  shapeGeo(s, env) {
    const gl = this.gl; let g = this.geo.get(s.id);
    if (g && g.rev === env.rev && g.W === this.W && g.H === this.H) return g;
    if (!g) {
      g = { vao: gl.createVertexArray(), vbo: gl.createBuffer() };
      gl.bindVertexArray(g.vao); gl.bindBuffer(gl.ARRAY_BUFFER, g.vbo);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12);
      this.geo.set(s.id, g);
    }
    let data; const W = this.W, H = this.H;
    if (s.type === 'quad' || s.type === 'circle') {
      data = triangles(s, env.master); const q = worldPts(s, env.master).map(p => [p[0]*W, p[1]*H]);
      const d = (a,b) => Math.hypot(q[a][0]-q[b][0], q[a][1]-q[b][1]);
      g.aspect = (d(0,1)+d(3,2)) / Math.max(1, d(0,3)+d(1,2));
    } else {
      const pts = curve(worldPts(s, env.master), s.smooth).slice(0, 128);
      const b = bbox(pts); g.n = pts.length; g.P = new Float32Array(pts.flatMap(p => [p[0]*W, p[1]*H]));
      g.box = [b[0]*W, b[1]*H, b[2]*W, b[3]*H]; g.aspect = g.box[2]/Math.max(1, g.box[3]);
      const pad = s.type === 'mask' ? 1 : .01; // the mask can be soft past its own edge
      const x0 = -pad, x1 = 1+pad, X = u => b[0]+u*b[2], Y = v => b[1]+v*b[3];
      let q = [[X(x0),Y(x0),x0,x0],[X(x1),Y(x0),x1,x0],[X(x0),Y(x1),x0,x1],[X(x1),Y(x1),x1,x1]];
      if (s.type === 'mask') { // cover the whole picture, so an inverted mask works too
        const f = (x,y) => [x, y, (x-b[0])/(b[2]||1e-6), (y-b[1])/(b[3]||1e-6)]; q = [f(0,0), f(1,0), f(0,1), f(1,1)];
      }
      data = new Float32Array([0,1,2,1,3,2].flatMap(i => [q[i][0], q[i][1], 1, q[i][2], q[i][3]]));
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, g.vbo); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    g.count = data.length/5; g.rev = env.rev; g.W = W; g.H = H; return g;
  }
  scene(env, looks) {
    const gl = this.gl;
    gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const s of env.surfaces) {
      const L = s.type === 'mask' ? s.look : looks ? looks[s.id] : s.look;
      if (!L || !L.on || L.opacity <= 0) continue;
      let tex = null, m, rt;
      if (s.type !== 'mask') { m = env.media.get(L.media); rt = m && env.rt(m); if (!m || !rt) continue; tex = this.texture(m, rt, env); if (!tex) continue; }
      const g = this.shapeGeo(s, env), { p, u } = this.main;
      gl.useProgram(p); gl.bindVertexArray(g.vao); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD);
      gl.uniform1i(u.shape, { quad:0, circle:1, poly:2, mask:3 }[s.type]);
      if (g.P) { gl.uniform1i(u.nP, g.n); gl.uniform2fv(u.P, g.P); gl.uniform4fv(u.box, g.box); }
      const small = g.box ? Math.min(g.box[2], g.box[3]) : 1;
      gl.uniform1f(u.fea, L.feather*.5*(g.box ? small : 1));
      if (s.type === 'mask') {
        gl.uniform1f(u.opa, L.opacity*(env.maskAlpha ?? 1)); gl.uniform1f(u.inv, L.invert ? 1 : 0);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, g.count); continue;
      }
      const hit = L.react === 'none' ? 0 : env.bass*L.reactAmt, sc = env.scroll(s.id);
      const quarter = L.rot % 180 !== 0, mw = m.type === 'fx' ? this.genW : rt.w, mh = m.type === 'fx' ? this.genH : rt.h;
      let ma = (mw*L.crop[2])/(mh*L.crop[3]); if (quarter) ma = 1/ma;
      const k = g.aspect/ma; let fit = [1,1];
      if (L.fit === 'fill') fit = k > 1 ? [1,1/k] : [k,1]; else if (L.fit === 'whole') fit = k > 1 ? [k,1] : [1,1/k];
      if (quarter) fit.reverse();
      gl.uniform4fv(u.crop, L.crop); gl.uniform2f(u.scroll, sc.x, sc.y); gl.uniform2fv(u.fit, fit);
      gl.uniform2f(u.flip, L.flipX ? -1 : 1, L.flipY ? -1 : 1); gl.uniform1f(u.rot, -L.rot*Math.PI/180);
      const fx = FX.findIndex(f => f[0] === L.fx);
      gl.uniform1i(u.fx, Math.max(0, fx)); gl.uniform1f(u.amt, L.fxAmt);
      gl.uniform1i(u.wrap, (sc.x || sc.y || fx === 2 || fx === 4 || fx === 5) && L.fit !== 'whole' ? 1 : 0);
      gl.uniform1f(u.time, env.time); gl.uniform1f(u.zoom, L.react === 'zoom' ? 1+hit*.6 : 1);
      let opa = L.opacity; if (L.pulse > 0) opa *= .55+.45*Math.sin(env.time*L.pulse*Math.PI*2);
      if (L.react === 'light') opa *= Math.min(1, 1-L.reactAmt+env.bass*L.reactAmt*1.4);
      gl.uniform1f(u.opa, Math.max(0, opa)); gl.uniform1f(u.bri, L.bright); gl.uniform1f(u.con, L.contrast); gl.uniform1f(u.sat, L.sat);
      gl.uniform1f(u.hue, (L.hue + (L.react === 'colour' ? hit*180 : 0))*Math.PI/180); gl.uniform1f(u.neg, L.negative ? 1 : 0);
      gl.uniform3fv(u.tint, rgb(L.tint)); gl.uniform1f(u.gain, env.gain);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(u.tex, 0);
      const b = L.blend;
      if (b === 'add') gl.blendFunc(gl.ONE, gl.ONE); else if (b === 'screen') gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
      else if (b === 'multiply') gl.blendFunc(gl.DST_COLOR, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLES, 0, g.count);
    }
  }
  onto(fbo) { this.now = fbo; this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, fbo); this.gl.viewport(0, 0, this.W, this.H); }
  draw(env) {
    if (this.lost) return;
    const gl = this.gl; this.W = this.canvas.width; this.H = this.canvas.height;
    const fade = env.fade;
    if (!fade) { this.onto(null); this.scene(env); return; }
    if (!this.fades[0] || this.fades[0].w !== this.W || this.fades[0].h !== this.H) {
      for (const f of this.fades) { gl.deleteTexture(f.tex); gl.deleteFramebuffer(f.fbo); }
      this.fades = [this.target(this.W, this.H), this.target(this.W, this.H)];
    }
    [fade.from, null].forEach((looks, i) => { this.onto(this.fades[i].fbo); this.scene(env, looks); });
    this.onto(null); gl.disable(gl.BLEND);
    const { p, u } = this.mix; gl.useProgram(p); gl.bindVertexArray(this.empty);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.fades[0].tex); gl.uniform1i(u.X, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.fades[1].tex); gl.uniform1i(u.Y, 1);
    gl.uniform1f(u.t, fade.t); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.activeTexture(gl.TEXTURE0);
  }
  forget(id) {
    const gl = this.gl, t = this.tex.get(id), g = this.gen.get(id);
    if (t) { gl.deleteTexture(t.tex); this.tex.delete(id); }
    if (g) { gl.deleteTexture(g.tex); gl.deleteFramebuffer(g.fbo); this.gen.delete(id); }
  }
}
