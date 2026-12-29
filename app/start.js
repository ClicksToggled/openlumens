// The start screen: a small stack of blocks in a dark room, lit by a pretend projector. Drawn by the graphics card, written for OpenLumens.
import { calm } from './ui.js';
const VS = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}`;
// x, z, half width, half depth, height
const BLOCKS = [[-1.62,.55,.5,.5,1.05],[-.58,.15,.5,.72,2.15],[.46,-.3,.5,.95,3.3],[1.5,.05,.5,.62,1.65],[.36,1.12,.36,.36,.72],[1.34,1.3,.3,.3,.42],[-.72,-1.3,.62,.5,2.8],[1.62,-1.25,.55,.5,2.45],[-1.5,1.72,.26,.26,.36]];
const N = BLOCKS.length;
const FS = `#version 300 es
precision highp float;out vec4 o;uniform vec2 R,M;uniform float T,IN;
const vec3 C[${N}]=vec3[](${BLOCKS.map(b => `vec3(${[b[0], b[4]/2, b[1]].map(v => v.toFixed(3))})`)});
const vec3 H[${N}]=vec3[](${BLOCKS.map(b => `vec3(${[b[2], b[4]/2, b[3]].map(v => v.toFixed(3))})`)});
const vec3 LAMP=vec3(-3.4,3.1,8.6);
float h(vec2 p){p=fract(p*vec2(.1731,.3127));p+=dot(p,p.yx+27.17);return fract((p.x+p.y)*p.x*3.71);}
float hit(vec3 a,vec3 d,out vec3 n,out int k){float best=1e5;k=-1;n=vec3(0);vec3 m=1./d;
 for(int i=0;i<${N};i++){vec3 q=(a-C[i])*m,e=abs(m)*H[i],s=-q-e,f=-q+e;float x=max(max(s.x,s.y),s.z),y=min(min(f.x,f.y),f.z);
  if(x<y&&x>.001&&x<best){best=x;k=i;n=-sign(d)*step(s.yzx,s.xyz)*step(s.zxy,s.xyz);}}return best;}
bool dark(vec3 a,vec3 d,float far){vec3 m=1./d;for(int i=0;i<${N};i++){vec3 q=(a-C[i])*m,e=abs(m)*H[i],s=-q-e,f=-q+e;float x=max(max(s.x,s.y),s.z),y=min(min(f.x,f.y),f.z);if(x<y&&y>.002&&x<far)return true;}return false;}
float line(float d,float w){return smoothstep(w,0.,d);}
const vec3 WARM=vec3(1.,.62,.24),WHITE=vec3(1.,.93,.84),COOL=vec3(.36,.52,.78);
// What the pretend projector shows on one side of one block. u runs over that side in real size, s is its size.
vec3 show(int w,vec2 u,vec2 s,vec3 p,float id){
 vec2 e=min(u,s-u);float d=min(e.x,e.y),px=.012;
 if(w==0){float run=u.x+u.y+id*1.7,g=.25+pow(.5+.5*sin(run*2.2-T*2.4),6.);vec2 c=min(u,s-u);float dot_=line(length(c-.06)-.035,.012);
  return WHITE*(line(abs(d-.06),px*1.6)*g*1.7*step(.045,d)+dot_*1.6)+WARM*exp(-d*9.)*.16*g;}
 if(w==1){float f=p.y*7.+(p.x-p.z)*1.2-T*.9,b=smoothstep(.34,.30,abs(fract(f)-.5)),r=.35+.65*pow(.5+.5*sin(p.y*1.6-T*.8+id*.6),2.);return mix(WARM,WHITE,smoothstep(.4,3.2,p.y))*b*r*1.15;}
 if(w==2){float a=.5+.5*sin(p.x*.9+p.y*.8-T*.55+sin(p.z*1.3+T*.3)),b=.5+.5*sin(p.y*1.5-p.x*.7+T*.42);return mix(mix(vec3(.62,.05,.02),vec3(1.,.42,.08),a),vec3(1.,.86,.62),b*b*b)*(.3+.95*a);}
 vec2 n=max(vec2(1.),floor(s*5.)),g=u/s*n,c=floor(g),f=min(fract(g),1.-fract(g))*s/n;float r=h(c+id*13.),on=smoothstep(.25,.9,sin(T*(.5+r*.9)+r*30.));
 return mix(WARM,mix(WHITE,COOL,step(.86,r)),r)*smoothstep(.018,.03,min(f.x,f.y))*(.05+on)*1.1;}
vec3 light(vec3 p,vec3 n,int k){
 vec3 q=p-C[k]+H[k],z=H[k]*2.;vec2 u=n.x!=0.?q.zy:n.y!=0.?q.xz:q.xy,s=n.x!=0.?z.zy:n.y!=0.?z.xz:z.xy;float id=float(k)+dot(abs(n),vec3(0,.33,.66));
 float cyc=T/9.,at=fract(cyc);int a=int(mod(floor(cyc),4.)),b=int(mod(floor(cyc)+1.,4.));
 float wipe=smoothstep(0.,.08,at-.86-.05*h(vec2(id,2.)));
 return mix(show(a,u,s,p,id),show(b,u,s,p,id),wipe);}
vec3 glow(){float c=T/9.,m=smoothstep(.86,1.,fract(c));vec4 v=vec4(.16,.5,.72,.42);int a=int(mod(floor(c),4.));return WARM*mix(v[a],v[(a+1)%4],m);}
vec3 shade(vec3 a,vec3 d,out vec3 p,out vec3 n,out int k){
 float t=hit(a,d,n,k),fl=d.y<0.?-a.y/d.y:1e5;vec3 amb=vec3(.012,.013,.016);
 if(k>=0&&t<fl){p=a+d*t;vec3 l=LAMP-p;float far=length(l);l/=far;float nl=max(dot(n,l),0.);vec3 c=amb*(1.4+n.y+.5*n.x)*(.5+.3*p.y);
  c+=glow()*.05*exp(-p.y*1.1);if(nl>0.&&!dark(p+n*.004,l,far))c+=light(p,n,k)*pow(nl,.55)*1.25;return c*IN;}
 k=-1;n=vec3(0,1,0);if(fl>=60.){p=a+d*60.;return vec3(0);}
 p=a+d*fl;float near=1e5,shut=1.;for(int i=0;i<${N};i++){vec2 q=max(abs(p.xz-C[i].xz)-H[i].xz,0.);near=min(near,length(q));}
 float r=length(p.xz);vec3 c=amb*exp(-r*.2)*1.2+glow()*.17*exp(-near*1.5)*(.3+.7*smoothstep(-2.,3.,p.z));c*=1.-.65*exp(-near*14.);return c*IN;}
void main(){
 vec3 sum=vec3(0);float asp=R.x/R.y,wide=smoothstep(1.,1.7,asp);
 float ang=.62+.16*sin(T*.07)+M.x*.09,up=2.35+M.y*.35;vec3 at=vec3(0,1.28,0),eye=vec3(sin(ang)*-9.6,up,cos(ang)*9.6);
 vec3 f=normalize(at-eye),r=normalize(cross(f,vec3(0,1,0))),v=cross(r,f);
 for(int s=0;s<2;s++){vec2 j=s==0?vec2(.25,.25):vec2(-.25,-.25),uv=(gl_FragCoord.xy+j-.5*R)/R.y;uv.x-=.40*wide*min(asp,2.1)/1.78;uv.y-=.055;
  vec3 d=normalize(f*1.62+r*uv.x+v*uv.y),p,n;int k;vec3 c=shade(eye,d,p,n,k);
  if(k<0&&d.y<0.&&length(p.xz)<14.){vec3 q,m;int z;float rough=(h(gl_FragCoord.xy+float(s))-.5)*.011;vec3 b=shade(p+vec3(0,.002,0),normalize(reflect(d,vec3(0,1,0))+vec3(rough,0,rough)),q,m,z);if(z>=0)c+=b*(.10+.42*pow(1.+d.y,5.))*exp(-q.y*.55);}
  sum+=c;}
 vec3 c=sum*.5;c=c/(1.+c*.28);c=pow(c,vec3(1./2.2));c+=(h(gl_FragCoord.xy+fract(T)*91.)-.5)/200.;o=vec4(c,1);}`;

export function hero(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) return { run() {}, stop() {}, on: () => false };
  let u, on = false, raf = 0, begun = 0, slow = 0, scale = 1, last = 0; const m = [0, 0], want = [0, 0];
  const build = () => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error('Start picture: ' + gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
    gl.linkProgram(p); gl.useProgram(p); gl.bindVertexArray(gl.createVertexArray()); u = Object.fromEntries(['R','M','T','IN'].map(n => [n, gl.getUniformLocation(p, n)])); };
  build(); canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', build);
  const draw = now => {
    const b = canvas.getBoundingClientRect(), k = Math.min(devicePixelRatio, 1600/Math.max(1, b.width))*scale, w = Math.max(2, Math.round(b.width*k)), h = Math.max(2, Math.round(b.height*k));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    const t = calm.matches ? 12 : (now-begun)/1000+hero.from; m[0] += (want[0]-m[0])*.04; m[1] += (want[1]-m[1])*.04;
    gl.uniform2f(u.R, w, h); gl.uniform2f(u.M, ...m); gl.uniform1f(u.T, t); gl.uniform1f(u.IN, calm.matches ? 1 : Math.min(1, (now-begun)/900)); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const loop = now => { if (!on) return; raf = requestAnimationFrame(loop); if (calm.matches && canvas.width > 300 && now-last < 500) return;
    if (now-last > 21 && now-begun > 1500 && last) { if (++slow > 20 && scale > .55) { scale *= .85; slow = 0; } } else slow = Math.max(0, slow-.5); // weaker computers get a softer picture, not a jerky one
    last = now; draw(now); };
  addEventListener('pointermove', e => { want[0] = e.clientX/innerWidth*2-1; want[1] = 1-e.clientY/innerHeight*2; });
  return { run() { if (on) return; on = true; begun = performance.now(); last = 0; raf = requestAnimationFrame(loop); }, stop() { on = false; cancelAnimationFrame(raf); }, on: () => on };
}
hero.from = 9;
