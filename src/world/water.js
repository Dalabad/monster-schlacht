import * as THREE from 'three';
import { PI, V } from '../core/math.js';
import { hash } from '../core/noise.js';
import { raw } from '../render/colors.js';
import { SKY, SUN } from './palette.js';

let rip = null;

function ripples() {
  if (rip) return rip;
  const N = 256,
    H = (x, y) => {
      let v = 0;
      for (let i = 0; i < 14; i++) {
        const a = hash(i, 1) * 6.28,
          k = 1 + Math.floor(hash(i, 2) * 7);
        v +=
          Math.sin(
            ((Math.round(Math.cos(a) * k) * x + Math.round(Math.sin(a) * k) * y) / N) * 2 * PI +
              hash(i, 3) * 6,
          ) /
          (1 + k * 0.55);
      }
      return v;
    };
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const x = c.getContext('2d'),
    d = x.createImageData(N, N);
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const h = H(i, j),
        n = V((h - H(i + 1, j)) * 2.6, (h - H(i, j + 1)) * 2.6, 1).normalize(),
        k = (j * N + i) * 4;
      d.data[k] = n.x * 127 + 128;
      d.data[k + 1] = n.y * 127 + 128;
      d.data[k + 2] = n.z * 127 + 128;
      d.data[k + 3] = 255;
    }
  x.putImageData(d, 0, 0);
  rip = new THREE.CanvasTexture(c);
  rip.wrapS = rip.wrapT = THREE.RepeatWrapping;
  return rip;
}

/* river: depth colour, sky reflection, sun glints, ripples that follow the bends, foam at the banks */
const RIVER =
  'uniform vec4 riv;vec2 flow(vec3 p){float u=p.x*riv.x+p.z*riv.y,v=p.z*riv.x-p.x*riv.y;return vec2(u+8.-sin(v*.035+riv.z)*riv.w,v);}' +
  /* height of the waves and its slope across and along the river: four swells that run downstream at different speeds */
  'vec3 wave(vec2 f,float t){vec3 r=vec3(0.);vec4 k;float a;k=vec4(.35,1.15,2.6,.050);a=f.x*k.x+f.y*k.y-t*k.z;r+=k.w*vec3(sin(a),k.xy*cos(a));k=vec4(-.8,1.7,3.7,.030);a=f.x*k.x+f.y*k.y-t*k.z;r+=k.w*vec3(sin(a),k.xy*cos(a));k=vec4(1.5,.7,2.1,.026);a=f.x*k.x+f.y*k.y-t*k.z;r+=k.w*vec3(sin(a),k.xy*cos(a));k=vec4(-1.9,2.6,5.2,.014);a=f.x*k.x+f.y*k.y-t*k.z;r+=k.w*vec3(sin(a),k.xy*cos(a));return r;}';

export function waterMat(riv) {
  return new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    uniforms: {
      time: { value: 0 },
      rip: { value: ripples() },
      haze: { value: raw(SKY.haze) },
      sun: { value: V(...SUN).normalize() },
      riv: { value: new THREE.Vector4(...riv) },
    },
    vertexShader:
      'uniform float time;attribute vec2 info;varying vec3 vP;varying vec2 vI;' +
      RIVER +
      'void main(){vP=position;vI=info;if(info.y<.001)vP.y+=wave(flow(position),time).x*(.35+.65*smoothstep(0.,1.5,info.x));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
    fragmentShader: `uniform float time;uniform sampler2D rip;uniform vec3 haze,sun;varying vec3 vP;varying vec2 vI;${RIVER}
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 a=mix(vec3(1.,.83,.72),vec3(.62,.80,.76),smoothstep(0.,.32,y));return mix(a,vec3(.20,.62,.62),smoothstep(.3,.9,y));}
void main(){
 float dist=length(cameraPosition-vP);vec3 V0=normalize(cameraPosition-vP);
 if(vI.y>.001){ // waterfall
  float s=texture2D(rip,vec2((vP.x+vP.z)*.21,vP.y*.035+time*.55)).r,q=texture2D(rip,vec2((vP.x-vP.z)*.5,vP.y*.08+time*.9)).g;float w=smoothstep(.5,.78,s*.6+q*.5);
  vec3 c=mix(vec3(.05,.36,.46),vec3(.86,.97,1.),w*.8+.5*smoothstep(.12,0.,vI.y));c=mix(c,haze*.8,smoothstep(.2,1.,vI.y));gl_FragColor=vec4(c,mix(.95,.0,smoothstep(.55,1.,vI.y)));return;}
 vec2 f=flow(vP);float mid=smoothstep(0.,3.2,vI.x);float sp=mix(.35,1.,mid);
 /* the current is fast in the middle and slow at the banks */
 vec2 n1=texture2D(rip,f*vec2(.13,.07)-vec2(0.,time*.14)).xy,n2=texture2D(rip,f*vec2(.31,.2)+vec2(time*.03,-time*.31)).xy,n3=texture2D(rip,f*vec2(.83,.6)+vec2(-time*.09,-time*.62)).xy;
 vec3 wv=wave(f,time);vec2 n=(n1-.5)*.30+(n2-.5)*.34+(n3-.5)*.26;n=n*sp-wv.yz*(.5+.9*mid);n*=mix(1.,.3,smoothstep(25.,130.,dist));vec3 N=normalize(vec3(n.x*riv.x-n.y*riv.y,1.,n.x*riv.y+n.y*riv.x));
 float depth=smoothstep(.1,3.6,vI.x+n.x*1.6);float cosv=max(dot(N,V0),0.);float fr=.03+.97*pow(1.-cosv,5.);
 vec3 body=mix(vec3(.20,.70,.68),vec3(.02,.36,.47),depth);body+=vec3(.05,.17,.14)*(max(n.x+n.y,0.)*2.+wv.x*4.);
 vec3 R=reflect(-V0,N);R.y=abs(R.y);vec3 c=mix(body,sky(R),clamp(fr*.8,0.,.62));
 vec3 H=normalize(sun+V0);float g=pow(max(dot(N,H),0.),420.)*1.5+pow(max(dot(N,H),0.),60.)*.13;c+=vec3(1.,.93,.8)*g;
 float lace=texture2D(rip,f*vec2(.42,.3)-vec2(time*.02,time*.1)).b*.0+n2.x*.9+n3.y*.7;float edge=vI.x+sin(time*1.1+vP.z*.5+vP.x*.3)*.1;float foam=smoothstep(.42,.05,edge+(lace-.8)*.7)*.8+smoothstep(1.05,1.2,lace)*.22*mid;
 /* foam that drifts along in long torn streaks, and white tips on the higher waves */
 float st1=texture2D(rip,f*vec2(.36,.045)-vec2(sin(f.y*.12)*.05,time*.115)).x,st2=texture2D(rip,f*vec2(.95,.16)-vec2(0.,time*.42)).y;float drift=smoothstep(.60,.74,st1*.62+st2*.42)*.55*mid;float tip=smoothstep(.04,.10,wv.x)*smoothstep(.46,.66,st1*.5+st2*.5)*.4*mid;foam=max(foam,max(drift,tip)*smoothstep(110.,30.,dist));
 c=mix(c,vec3(.93,.99,1.),clamp(foam,0.,.85));float a=mix(.42,.9,depth);a=max(a,max(fr,foam));
 c=mix(c,haze,smoothstep(40.,190.,dist));gl_FragColor=vec4(c,a);}`,
  });
}
