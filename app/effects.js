// Moving pictures drawn by the graphics card. All written for OpenLumens.
export const HEAD = `#version 300 es
precision highp float;
in vec2 uv; out vec4 o;
uniform float T,S,AS,BASS; uniform vec3 A,B; uniform float SP[16];
#define PI 3.14159265
float h1(vec2 p){p=fract(p*vec2(.1731,.3127));p+=dot(p,p.yx+27.17);return fract((p.x+p.y)*p.x*3.71);}
vec2 h2(vec2 p){return vec2(h1(p),h1(p+71.3));}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.1;a*=.5;}return s;}
vec2 cell(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),q=h2(i+g);q=.5+.45*sin(T*.7+6.28*q);float d=length(g+q-f);
 if(d<a){b=a;a=d;}else if(d<b)b=d;}return vec2(a,b);}
`;
const F = (id, name, a, b, body, speed = 1, scale = 1) => ({ id, name, a, b, speed, scale, body });
export const EFFECTS = [
 F('solid','Plain colour','#ffffff','#000000','return A;'),
 F('gradient','Colour blend','#ff5c35','#2f4bff','float d=dot(uv-.5,vec2(cos(T*.4),sin(T*.4)))*S+.5;return mix(A,B,smoothstep(0.,1.,d));'),
 F('runner','Running outline','#ffd166','#000000',`vec2 q=uv;float d=min(min(q.x*AS,(1.-q.x)*AS),min(q.y,1.-q.y));
  float l;if(d==q.y)l=q.x*AS;else if(d==(1.-q.x)*AS)l=AS+q.y;else if(d==1.-q.y)l=AS+1.+(1.-q.x)*AS;else l=2.*AS+1.+1.-q.y;
  l/=2.*AS+2.;float run=pow(fract(l*2.-T*.25),3.);float line=smoothstep(.05*S,.03*S,d)+.35*exp(-d*14./S);return mix(B,A,clamp(line*(.12+run),0.,1.));`),
 F('neon','Neon grid','#22d3c5','#0a0320','vec2 g=abs(fract(p*4.+vec2(T*.1,-T*.25))-.5);float d=min(g.x,g.y);float l=.018/(d+.012);return B+A*min(l,1.6)*(.7+.3*sin(T+p.x*3.));'),
 F('stripes','Stripes','#f4f1e8','#c8102e','float w=(p.x+p.y)*6.-T;float d=abs(fract(w)-.5);return mix(A,B,smoothstep(.25-fwidth(w),.25+fwidth(w),d));'),
 F('checker','Chequers','#f4f1e8','#111111','vec2 q=floor(p*5.+vec2(T*.5,0));return mod(q.x+q.y,2.)<.5?A:B;'),
 F('rings','Rings','#7ee0ff','#06122b','float d=length(p)*10.-T*2.;return mix(B,A,pow(.5+.5*cos(d),4.));'),
 F('spiral','Spiral','#ff7ab6','#1b0b2e','float r=length(p),a=atan(p.y,p.x);float s=.5+.5*sin(a*3.+log(r+.02)*9.-T*2.);return mix(B,A,smoothstep(.35,.65,s));'),
 F('tunnel','Tunnel','#9be564','#02110a','float r=length(p)+.001,a=atan(p.y,p.x)/PI;vec2 q=vec2(a*6.,.6/r+T);vec2 g=abs(fract(q)-.5);float l=smoothstep(.1,0.,min(g.x,g.y));return mix(B,A,l)*smoothstep(0.,.5,r);'),
 F('ink','Ink flow','#ff9f43','#14213d','vec2 q=p*2.;vec2 w=vec2(fbm(q+T*.15),fbm(q+5.2-T*.12));float n=fbm(q+w*2.4);vec3 c=mix(B,A,smoothstep(.25,.75,n));return c+A*.35*pow(w.x,3.);'),
 F('fire','Fire','#ffb020','#b3140a','vec2 q=vec2(p.x*3.,uv.y*2.*S+T*1.3);float n=fbm(q+fbm(q*1.7)*.8);float h=uv.y;float f=smoothstep(1.-h*1.15,1.35-h*.6,n+.35);return B*f*1.4+A*pow(f,2.5)*1.1;'),
 F('water','Water light','#bff5ff','#035a7a','vec2 q=p*3.;vec2 a=cell(q+fbm(q+T*.2)*.7),b=cell(q*1.7-T*.1+4.);float l=pow(1.-(a.y-a.x),6.)+.5*pow(1.-(b.y-b.x),6.);return B+A*l*.7;'),
 F('cells','Stained glass','#e63973','#1f7a8c','vec2 q=p*3.5,c=cell(q);float e=smoothstep(.03,.09,c.y-c.x);float n=fbm(floor(q*2.)*.4+T*.1);return mix(A,B,smoothstep(.2,.9,c.x+n*.4))*e;'),
 F('stars','Starfield','#ffffff','#030612','vec3 c=B;for(int i=0;i<4;i++){float z=fract(float(i)*.25+T*.08);vec2 q=p*mix(16.,1.,z)+float(i)*17.3;vec2 g=floor(q),f=fract(q)-.5,r=h2(g)-.5;float d=length(f-r*.7);c+=A*smoothstep(.09,0.,d)*step(.55,h1(g+3.))*z*(1.-smoothstep(.85,1.,z));}return c;'),
 F('rain','Falling lights','#6dff9c','#000a04','vec2 q=vec2(p.x*22.,0.);float c=floor(q.x),r=h1(vec2(c,2.));float y=fract(uv.y*.8-T*(.12+.3*r)+r*7.);float t=pow(y,7.);float bl=step(.18,fract(uv.y*30.*S))*step(.2,fract(q.x));return B+A*t*bl*(.4+.6*h1(vec2(c,floor(uv.y*30.*S)+floor(T*5.))));'),
 F('dots','Dancing dots','#ffe066','#3a0ca3','vec2 q=p*9.;vec2 g=floor(q),f=fract(q)-.5;float r=.08+.34*(.5+.5*sin(T*2.+length(g)*.8));float d=length(f);return mix(A,B,smoothstep(r-.03,r+.03,d));'),
 F('sweep','Light sweep','#ffffff','#000000','float x=fract(uv.x-T*.25);float l=exp(-pow((x-.5)*14./S,2.));return B+A*l;'),
 F('glitter','Glitter','#ffdf8a','#1a1206','vec2 q=p*24.;vec2 g=floor(q),f=fract(q)-.5;float r=h1(g);float tw=pow(.5+.5*sin(T*(1.5+3.*r)+r*40.),12.);float s=max(0.,1.-length(f)*2.2)*tw;return B+A*s*1.6;'),
 F('bricks','Light bricks','#ff8552','#150d0a','vec2 q=p*vec2(5.,10.);q.x+=mod(floor(q.y),2.)*.5;vec2 g=floor(q),f=fract(q);float m=step(.04,f.x)*step(.08,f.y);float r=h1(g);float on=smoothstep(.2,1.,sin(T*(.5+r)+r*30.));return mix(B,A,on*m);'),
 F('waves','Glowing waves','#5ad1ff','#05070f','vec3 c=B;for(int i=0;i<5;i++){float f=float(i);float y=sin(p.x*(2.+f*.6)+T*(.6+f*.17)+f)*.16*(1.+BASS)+ (f-2.)*.05;c+=mix(A,A.gbr,f/6.)*.008/(abs(p.y-y)+.006);}return c;'),
 F('sound','Sound bars','#ff4d6d','#0b0b12','float n=16.;float i=floor(uv.x*n);float f=fract(uv.x*n);float v=SP[int(clamp(i,0.,15.))];v=max(v,.04+.05*sin(T*2.+i*.6));float h=1.-uv.y;float on=step(.12,f)*step(f,.88)*step(h,v)*step(.25,fract(h*26.));return mix(B,mix(A,A.brg,h),on);'),
];
export const fragment = e => HEAD + `vec3 fx(vec2 uv,vec2 p){${e.body}}
void main(){vec2 p=(uv-.5)*vec2(AS,1)*S;o=vec4(clamp(fx(uv,p),0.,1.),1);}`;
