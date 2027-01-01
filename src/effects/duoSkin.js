import * as THREE from 'three';
import { now } from '../core/state.js';
import { raw } from '../render/colors.js';
import { LOOKS } from './duoLooks.js';

/* A second surface around a weapon that shows its duo: glowing cracks, ice, stone and so on. It is the model of the weapon once more, a little larger, with a moving pattern.
   All skins share one shader, so that the browser builds it only once, behind the loading screen. */

const skins = [];
let base = null;

const makeMat = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      c1: { value: null },
      c2: { value: null },
      c3: { value: null },
      size: { value: 1 },
      rise: { value: 0 },
      jump: { value: 0 },
      glass: { value: 0 },
      grow: { value: 0.02 },
      power: { value: 1 },
      t: { value: 0 },
    },
    vertexShader:
      'uniform float grow;varying vec3 vP,vN,vV;void main(){vP=position;vec4 p=modelViewMatrix*vec4(position+normal*grow,1.);vN=normalMatrix*normal;vV=-p.xyz;gl_Position=projectionMatrix*p;}',
    fragmentShader: `
      uniform vec3 c1,c2,c3;uniform float size,rise,jump,glass,power,t;varying vec3 vP,vN,vV;
      float h(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
      void main(){
        vec3 p=vP*size*mix(1.,.55,glass)+vec3(0.,-rise*t,0.)+jump*floor(t*16.)*vec3(7.3,2.1,4.7);
        float a=n(p),b=n(p*2.3+5.),v=a*.65+b*.35,
          vein=smoothstep(.86,.97,1.-abs(2.*a-1.)),
          rim=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.);
        vec3 c=mix(c1,c2,smoothstep(.25,.6,v+rim*.25));
        c=mix(c,c3,clamp(vein*(1.-glass*(1.-jump))+smoothstep(.62,.8,v)*.6+rim*.45*(1.-jump),0.,1.));
        float see=clamp(.15+rim*.8+vein*jump+smoothstep(.5,.8,v)*.45*(1.-jump),0.,1.);
        gl_FragColor=vec4(c,mix(.95,see,glass)*power);
      }`,
  });

/* lay the skin of duo D around the weapon m, or take it off when D is null. power: 0 to 1 */
export function dress(m, D, power = 1) {
  if (!D) {
    undress(m);
    return;
  }
  let s = m.skin;
  if (!s) {
    s = skins.pop() || new THREE.Mesh(undefined, (base ||= makeMat()).clone());
    s.geometry = m.geometry;
    s.renderOrder = 1;
    /* the facets of a rock would come apart if each moved outwards */
    const rock = m.fxk === 'rock';
    s.scale.setScalar(rock ? 1.07 : 1);
    s.material.uniforms.grow.value = rock ? 0 : 0.018;
    s.material.uniforms.glass.value = m.fxk === 'bubble' ? 1 : 0;
    m.skin = s;
    m.add(s);
  }
  const u = s.material.uniforms;
  if (s.look !== D.look) {
    s.look = D.look;
    const { c, size, rise, jump } = LOOKS[D.look].skin;
    [u.c1.value, u.c2.value, u.c3.value] = c.map(raw);
    u.size.value = size;
    u.rise.value = rise;
    u.jump.value = jump || 0;
  }
  u.power.value = power;
  u.t.value = now % 600;
}

export function undress(m) {
  if (!m.skin) return;
  m.remove(m.skin);
  skins.push(m.skin);
  m.skin = null;
}
