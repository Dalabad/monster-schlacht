import * as THREE from 'three';
import { V } from '../core/math.js';
import { SUN } from '../world/palette.js';

/* Light in real units: colours are turned into light amounts, lit, then mapped back like a camera does. Haze glows towards the sun. */
{
  const C = THREE.ShaderChunk,
    d = V(...SUN).normalize(),
    v = d
      .toArray()
      .map((k) => k.toFixed(4))
      .join(',');
  C.alphatest_fragment += '\ndiffuseColor.rgb = pow( max( diffuseColor.rgb, 0. ), vec3( 2.2 ) );';
  C.fog_pars_vertex += '\n#ifdef USE_FOG\nvarying vec3 vToEye;\n#endif';
  C.fog_vertex += '\n#ifdef USE_FOG\nvToEye = mvPosition.xyz * mat3( viewMatrix );\n#endif';
  C.fog_pars_fragment += '\n#ifdef USE_FOG\nvarying vec3 vToEye;\n#endif';
  C.fog_fragment = C.fog_fragment.replace(
    'gl_FragColor.rgb, fogColor, fogFactor',
    `gl_FragColor.rgb, mix( fogColor, vec3( 1., .86, .72 ), .75 * pow( max( dot( normalize( vToEye ), vec3( ${v} ) ), 0. ), 5. ) ), fogFactor`,
  );
}
