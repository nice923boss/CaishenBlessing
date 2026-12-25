import * as THREE from 'three';
import { brocadeTexture, noiseTexture } from './textures.js';

// One material for everything that carries paint in its vertices:
//   color = albedo, surf = (metalness, roughness, glow, ambient occlusion), light = baked lamp light.
let shared = null;
export const surfaceUniforms = () => (shared ??= {
  uNoise: { value: noiseTexture() },
  uLamp: { value: 1 }, // strength of all baked lamp light; the show makes it flare and dim
  uClock: { value: 0 },
  uFlare: { value: new THREE.Vector4(0, 2, 0, 0.3) }, // one moving light on the baked temple: position, size
  uFlareColor: { value: new THREE.Color(0, 0, 0) },
  uWave: { value: new THREE.Vector4(0, 2, 0, 0) }, // ring of brighter lamps running outward: centre, radius
  uWaveGain: { value: 0 },
});
// Lamps of the temple are baked, so real-time lights (made for the statue and the dragons) skip it.
const NO_LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace(/NUM_(POINT|SPOT|DIR|RECT_AREA)_LIGHTS > 0/g, '0 > 1');
let brocade = null;

/**
 * lit: whether real-time lights count.
 * baked: geometry has the `light` attribute. cloth: gold-thread brocade. detail: size of the micro relief.
 * vertex: extra GLSL for animated users ({ head, normal, position }); fragment: { head, paint } may change diffuseColor, metalK, roughK, glowAdd.
 */
export function surface({ baked = false, cloth = false, detail = 3, relief = 1, lit = !baked, uniforms = {}, vertex = {}, fragment = {}, key = '', ...options } = {}) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, ...options });
  material.defines = { ...material.defines, DETAIL: detail.toFixed(3), RELIEF: relief.toFixed(3), ...(baked ? { BAKED: '' } : {}), ...(cloth ? { CLOTH: '' } : {}) };
  if (cloth) brocade ??= brocadeTexture();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, surfaceUniforms(), cloth ? { uBrocade: { value: brocade } } : {}, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', /* glsl */`#include <common>
        attribute vec4 surf;
        varying vec4 vSurf;
        varying vec3 vObj, vObjN;
        #ifdef BAKED
          attribute vec4 light;
          varying vec3 vLight;
        #endif
        ${vertex.head ?? ''}`)
      .replace('#include <color_vertex>', /* glsl */`
        vColor = vec4(color.rgb * color.rgb, 1.0);
        #ifdef USE_INSTANCING_COLOR
          vColor.rgb *= instanceColor.rgb;
        #endif
        vSurf = vec4(surf.x, surf.y, surf.z * 4.0, surf.w);
        vObj = position; vObjN = normal.xyz;
        #ifdef BAKED
          vLight = light.rgb * light.rgb * 8.0;
        #endif`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${vertex.normal ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vertex.position ?? ''}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */`#include <common>
        varying vec4 vSurf;
        varying vec3 vObj, vObjN;
        uniform sampler2D uNoise;
        uniform float uLamp, uClock;
        #ifdef BAKED
          varying vec3 vLight;
          uniform vec4 uFlare, uWave;
          uniform vec3 uFlareColor;
          uniform float uWaveGain;
        #endif
        #ifdef CLOTH
          uniform sampler2D uBrocade;
        #endif
        vec4 grain; float metalK, roughK; vec2 grainSlope; vec3 glowAdd = vec3(0.0);
        ${fragment.head ?? ''}`)
      .replace('#include <color_fragment>', /* glsl */`
        diffuseColor.rgb *= vColor.rgb;
        metalK = vSurf.x; roughK = vSurf.y;
        {
          vec3 w = abs(vObjN), gx = dFdx(vObj), gy = dFdy(vObj);
          vec2 p, dx, dy;
          if (w.x > w.y && w.x > w.z) { p = vObj.zy; dx = gx.zy; dy = gy.zy; }
          else if (w.y > w.z) { p = vObj.xz; dx = gx.xz; dy = gy.xz; }
          else { p = vObj.xy; dx = gx.xy; dy = gy.xy; }
          p *= DETAIL; dx *= DETAIL; dy *= DETAIL;
          grain = textureGrad(uNoise, p, dx, dy);
          // slope from neighbours in the same projection: screen derivatives would tear where the projection flips
          vec2 weight = vec2(0.3, 0.7);
          float h0 = dot(grain.rg, weight);
          grainSlope = vec2(dot(textureGrad(uNoise, p + dx, dx, dy).rg, weight), dot(textureGrad(uNoise, p + dy, dx, dy).rg, weight)) - h0;
          #ifdef CLOTH
            bool red = vColor.r > vColor.g * 5.0;
            if (red) {
              vec2 q = w.x > w.z * 1.3 ? vObj.zy : vObj.xy;
              vec2 qx = w.x > w.z * 1.3 ? gx.zy : gx.xy, qy = w.x > w.z * 1.3 ? gy.zy : gy.xy;
              float thread = smoothstep(0.35, 0.65, textureGrad(uBrocade, q * 2.6, qx * 2.6, qy * 2.6).r);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.30, 0.07), thread * 0.62);
              metalK = thread * 0.7; roughK = mix(0.52, 0.36, thread);
            }
          #endif
          float broad = textureGrad(uNoise, p.yx * 0.061 + 0.31, dx.yx * 0.061, dy.yx * 0.061).r; // slow stains that do not repeat every tile
          diffuseColor.rgb *= mix(0.93, 1.05, grain.g) * mix(1.0, 0.62 + 0.76 * broad, 1.0 - metalK);
          roughK = clamp(roughK * mix(0.88, 1.16, grain.g), 0.05, 1.0);
          ${fragment.paint ?? ''}
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughK;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalK;')
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        { // hand-beaten metal and uneven lacquer
          vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx);
          float det = dot(sx, r1);
          vec3 bend = sign(det) * (grainSlope.x * r1 + grainSlope.y * r2) * 0.0042 * RELIEF;
          float reach = exp(-dot(vViewPosition, vViewPosition) * 0.004);
          normal = normalize(abs(det) * normal - bend * reach);
        }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * vSurf.z + glowAdd;')
      .replace('#include <aomap_fragment>', /* glsl */`
        {
          float ao = vSurf.w;
          float nv = saturate(dot(geometryNormal, geometryViewDir));
          float so = saturate(pow(nv + ao, exp2(-16.0 * material.roughness - 1.0)) - 1.0 + ao);
          #ifdef BAKED
            float ring = (distance(vObj, uWave.xyz) - uWave.w) * 0.45;
            vec3 lamp = vLight * (uLamp + uWaveGain * exp(-ring * ring));
            vec3 toFlare = uFlare.xyz - vObj;
            lamp += uFlareColor * max(0.0, dot(normalize(vObjN), normalize(toFlare)) * 0.8 + 0.2) * ao / (dot(toFlare, toFlare) + uFlare.w);
            float level = dot(lamp, vec3(0.33));
            reflectedLight.indirectDiffuse += lamp * material.diffuseContribution;
            reflectedLight.indirectSpecular = reflectedLight.indirectSpecular * so * (0.16 + 1.5 * level / (0.35 + level))
              + lamp * material.specularColorBlended * 0.35 * metalK;
          #else
            reflectedLight.indirectDiffuse *= ao;
            reflectedLight.indirectSpecular *= so * uLamp;
          #endif
          float direct = mix(1.0, ao, 0.55);
          reflectedLight.directDiffuse *= direct;
          reflectedLight.directSpecular *= direct * ao;
        }`);
    if (!lit) shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', NO_LIGHTS);
  };
  material.customProgramCacheKey = () => `surface${baked}${cloth}${lit}${key}`;
  return material;
}
