import * as THREE from 'three';
import { V } from '../core/math.js';
import { SUN } from '../world/palette.js';

/* Changes to the shaders of three.js: haze glows towards the sun, and shiny things reflect only the sky picture. tests/shaders.test.js checks that the places still exist. */
{
  const C = THREE.ShaderChunk,
    d = V(...SUN).normalize(),
    v = d
      .toArray()
      .map((k) => k.toFixed(4))
      .join(',');
  C.fog_pars_vertex += '\n#ifdef USE_FOG\nvarying vec3 vToEye;\n#endif';
  C.fog_vertex += '\n#ifdef USE_FOG\nvToEye = mvPosition.xyz * mat3( viewMatrix );\n#endif';
  C.fog_pars_fragment += '\n#ifdef USE_FOG\nvarying vec3 vToEye;\n#endif';
  C.fog_fragment = C.fog_fragment.replace(
    'gl_FragColor.rgb, fogColor, fogFactor',
    `gl_FragColor.rgb, mix( fogColor, vec3( 1., .86, .72 ), .75 * pow( max( dot( normalize( vToEye ), vec3( ${v} ) ), 0. ), 5. ) ), fogFactor`,
  );
  /* materials with a sky picture already reflect the sky. The light from the sky would be reflected a second time and make black and metal parts pale. */
  C.lights_fragment_begin = C.lights_fragment_begin.replace(
    'vec3 radiance = getIndirectLightRadiance( reflect( - geometryViewDir, radianceNormal ), radianceNormal, material.roughness );',
    (line) => `#ifdef USE_ENVMAP\nvec3 radiance = vec3( 0. );\n#else\n${line}\n#endif`,
  );
}
