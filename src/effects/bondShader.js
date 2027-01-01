/* The shaders of the bond between two heroes: threads of light that wind around each other, a soft glow behind them and star glints around them. k runs from 0 at the first hero to 1 at the second one. */

export const BITES = 4; // places at most where one bond burns monsters at the same time

/* L: length in metres, S: 1 close to 0.25 just before it breaks, P: place of the flash (below 0: none), on: fades in and out, bite: place, strength and half the width of each burn */
const SHARED = `uniform float t,L,S,P,on;uniform vec3 A,Z,mint,ca,cz;uniform vec3 bite[${BITES}];
float flash(float k,float w){return P<0.?0.:exp(-pow((k-P)*L/w,2.));}
float heat(float k){float h=0.;for(int i=0;i<${BITES};i++)h+=bite[i].y*exp(-pow(max(0.,abs(k-bite[i].x)*L-bite[i].z)/.55,2.));return min(h,1.);}
vec3 tint(float k){return mix(mix(ca,mint,smoothstep(0.,.6,k)),cz,smoothstep(.4,1.,k));}
const vec3 HOT=vec3(1.,.42,.16);`;

/* a ribbon that always turns its face to the camera; w: half its width */
const ribbon = (w) => `${SHARED}varying vec2 q;
vec3 at(float k){return mix(A,Z,k)+vec3(0.,.48*k*(1.-k),0.);}
void main(){q=vec2(position.x,position.y);vec3 p=at(q.x),d=normalize(at(q.x+.01)-at(q.x-.01)),s=normalize(cross(cameraPosition-p,d));gl_Position=projectionMatrix*viewMatrix*vec4(p+s*q.y*${w.toFixed(2)},1.);}`;

export const GLOW = {
  vertexShader: ribbon(0.95),
  /* a little shade belongs to the glow, so that it also shows on bright ground */
  fragmentShader: `${SHARED}varying vec2 q;void main(){float y=q.y,e=1.-y*y,T=smoothstep(0.,.35,q.x*L)*smoothstep(0.,.35,(1.-q.x)*L)*on,h=heat(q.x);
float g=exp(-y*y*9.)*(.9+.1*sin(q.x*L*1.3-t*1.5));float l=g*.42*(.4+.6*S)+flash(q.x,1.1)*.35*exp(-y*y*5.)+h*.6*exp(-y*y*7.);float shade=exp(-y*y*3.5)*e*.46*S;
gl_FragColor=vec4(mix(tint(q.x),HOT,h*.85)*l,l*.3+shade)*T*e;}`,
};

const frac = (x) => x - Math.floor(x),
  pick = (i, k) => frac(Math.sin(i * 127.1 + k * 311.7) * 43758.5),
  f = (x) => x.toFixed(4);

/* one thread. All its own numbers are written into the shader, so that the graphics chip does not have to work them out for each point. */
const thread = (i, n) => {
  const a = (i / n) * 6.2832;
  return `w=x*${f(0.75 + pick(i, 1) * 0.5)}-t*${f(1.1 + pick(i, 2) * 0.7)}+${f(a)};
d=abs(q.y-R*${f(0.35 + 0.65 * pick(i, 3))}*(.75+.25*sin(t*1.05+${f(a * 3)}))*sin(w)-sway);front=.35+.65*(.5+.5*cos(w));
wd=${f(0.0066 + pick(i, 4) * 0.0088)}*fat;line=smoothstep(wd+aa,wd*.3,d)*front;glow=exp(-d*26.)*.2*front;
C+=mix(base,vec3(${f(1 - pick(i, 5) * 0.35)},${f(0.95 - pick(i, 5) * 0.05)},${f(0.75 + pick(i, 5) * 0.25)}),.25)*(glow*1.1+line*.35)+vec3(line*(.55+.45*sin(x*2.6-t*5.+${f(a * 5)}))*.55);sum+=line*.45+glow*.35;`;
};

export const silk = (n) => ({
  vertexShader: ribbon(0.6),
  fragmentShader: `${SHARED}varying vec2 q;void main(){float x=q.x*L,T=smoothstep(0.,.35,x)*smoothstep(0.,.35,L-x)*on,p=flash(q.x,.8),h=heat(q.x);
float env=pow(max(sin(q.x*3.1416),0.),.6),R=.62*(.45+.55*S)*env*(1.-.55*h),sway=.07*env*sin(x*.6+t*1.05)+h*.05*sin(t*31.+x*9.),aa=fwidth(q.y)*1.2,fat=1.+1.5*p+1.6*h;
vec3 base=mix(tint(q.x),HOT,h*.9),C=vec3(0.);float sum=0.,w,d,front,wd,line,glow;
${Array.from({ length: n }, (_, i) => thread(i, n)).join('\n')}
C+=vec3(p*.9+h*.5)*exp(-q.y*q.y*30.);float B=(.5+.5*S)*T;gl_FragColor=vec4(min(C,vec3(1.35))*B,min(1.,sum)*B);}`,
});

/* glints: each has four random numbers (seed) and floats along the bond and around it */
export const GLINT = {
  vertexShader: `attribute vec4 seed;${SHARED}varying vec2 q;varying vec3 C;varying float O;
void main(){q=position.xy;vec3 dir=normalize(Z-A),sx=normalize(cross(dir,vec3(0.,1.,0.))),sy=cross(sx,dir);
float k=fract(seed.x+t/6.*(seed.z>.5?1.:-1.)*(1.+floor(seed.y*1.99))),a=seed.w*6.283+t*1.05,r=.12+.42*seed.y;
vec3 p=mix(A,Z,k);p.y+=.48*k*(1.-k)+.1*sin(t*1.05+seed.z*6.283);p+=(sx*cos(a)+sy*sin(a))*r*mix(.25,1.,pow(max(sin(k*3.1416),0.),.5));
float u=flash(k,.8),h=heat(k);O=(.45+.55*pow(.5+.5*sin(t*3.1416*(1.+floor(seed.z*3.))+seed.w*6.283),2.))*(.35+.65*S)*(1.+u*1.6+h)*smoothstep(0.,.05,k)*smoothstep(1.,.95,k)*on;
C=mix(mix(tint(k),vec3(1.,.93,.7),step(.72,seed.z)*.7),HOT,h);vec4 v=viewMatrix*vec4(p,1.);v.xy+=q*.15*(.45+.9*seed.y*seed.y)*(1.+u*.8);gl_Position=projectionMatrix*v;}`,
  fragmentShader: `varying vec2 q;varying vec3 C;varying float O;void main(){float r=length(q),e=max(0.,1.-r),g=exp(-r*r*14.)*.55,core=exp(-r*r*120.),x=e*(exp(-abs(q.x)*34.)+exp(-abs(q.y)*34.))*.8;
gl_FragColor=vec4((C*(g*1.3+x)+vec3(core*1.4+x*.5))*e,min(1.,(g+x+core*1.4)*e)*.5)*O;}`,
};
