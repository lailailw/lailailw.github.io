import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'

const vertexShader = /* glsl */ `
  uniform sampler2D uDepth;
  uniform float uDepthScale;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    float d = texture2D(uDepth, uv).r;
    vec3 p = position;
    p.z += d * uDepthScale;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uOpacity;
  uniform float uEdge;
  uniform float uExposure;
  uniform float uLight;       // 0..1 practical light level (lighter flame, desk lamp)
  uniform vec2 uLightUv;
  uniform vec2 uMask;         // painted-light mask radii, in plate-height units
  uniform float uAspect;
  uniform vec3 uLightColor;
  uniform float uMaskPainted; // 1 = hide the light source painted into the photo
  uniform vec2 uLightUv2;     // optional second painted lamp, dimmed together with the first
  uniform vec2 uMask2;
  uniform float uHas2;
  uniform float uFlash;       // lightning: lifts the bright window area most
  uniform sampler2D uWin;     // optional window mask (white = glass / storm outside)
  uniform float uHasWin;
  uniform float uTime;
  uniform vec3 uBolt;         // lightning bolt: x (uv), seed, strength
  uniform vec3 uSwallow;      // throat warp: centre uv (x, y), strength -1..1
  uniform vec2 uSwallowR;     // its radii (plate-height units)
  uniform float uRipple;      // rain ripples on a wet floor: strength (0 = off)
  uniform float uFloor;       // floor starts at this GL v (below it)
  varying vec2 vUv;

  float hash1(float x) { return fract(sin(x * 127.1) * 43758.5453); }
  float noise1(float x) { float i = floor(x); float f = fract(x); return mix(hash1(i), hash1(i + 1.0), f * f * (3.0 - 2.0 * f)); }

  // one layer of rain streaks seen through the glass: thin, slanted, falling, random per column and cycle
  float rainLayer(vec2 q, float n, float speed, float len, float density) {
    q.x += q.y * 0.09;                         // wind slant
    float cx = q.x * n;
    float id = floor(cx);
    float h = hash1(id);
    float fy = q.y * 1.3 + uTime * speed * (0.75 + h * 0.5) + h * 7.0;
    float cyc = floor(fy);
    float y = fract(fy);                       // 0 at the drop's head, growing up its tail
    float on = step(1.0 - density, hash1(id * 1.7 + cyc * 13.1));
    float x = abs(fract(cx) - 0.5 + (hash1(id + cyc) - 0.5) * 0.6);
    float thin = 1.0 - smoothstep(0.0, 0.07, x);
    float tail = (1.0 - smoothstep(0.0, len, y)) * smoothstep(0.0, 0.01, y);
    return thin * tail * on;
  }

  // rain ripples on the street: cells laid out in ground space (wider and taller near the camera),
  // each cell rings out from a random point on its own clock
  float ripples(vec2 uv) {
    float below = uFloor - uv.y;                      // 0 at the floor's far edge, grows toward the camera
    if (below <= 0.0) return 0.0;
    float z = 1.0 / (below + 0.04);                   // ground depth: big far away
    vec2 g = vec2((uv.x - 0.5) * uAspect * z * 0.55, z * 0.55);
    float acc = 0.0;
    for (int k = 0; k < 2; k++) {
      vec2 q = g * (k == 0 ? 1.0 : 1.7) + float(k) * 7.31;
      vec2 id = floor(q);
      vec2 f = fract(q) - 0.5;
      float h = hash1(id.x * 17.0 + id.y * 131.0 + float(k) * 3.0);
      vec2 o = vec2(hash1(h * 91.0), hash1(h * 53.0)) - 0.5;
      float t = fract(uTime * (0.7 + h * 0.6) + h * 9.0);
      vec2 dvec = (f - o * 0.6) * vec2(1.0, 2.2);    // squashed: rings lie flat on the ground
      float d = length(dvec);
      float r = t * 0.42;
      float ring = exp(-pow((d - r) * 22.0, 2.0)) * (1.0 - t) * (1.0 - t);
      acc += ring;
    }
    return acc * smoothstep(0.0, 0.05, below);
  }

  // jagged bolt from the top of the sky down to the skyline
  float bolt(vec2 uv, float bx, float seed, float aspect) {
    float v = uv.y;
    float x = bx + (noise1(v * 7.0 + seed) - 0.5) * 0.07 + (noise1(v * 31.0 + seed * 3.0) - 0.5) * 0.018;
    float d = abs(uv.x - x) * aspect;
    float main = (exp(-d * 700.0) + exp(-d * 90.0) * 0.25) * smoothstep(0.52, 0.6, v);
    // one fork splitting off partway down
    float bx2 = x + (0.78 - v) * (hash1(seed) > 0.5 ? 0.25 : -0.25);
    float d2 = abs(uv.x - bx2 - (noise1(v * 23.0 + seed * 5.0) - 0.5) * 0.02) * aspect;
    float fork = (exp(-d2 * 900.0) + exp(-d2 * 120.0) * 0.2) * step(v, 0.78) * smoothstep(0.62, 0.7, v) * 0.6;
    return main + fork;
  }

  void main() {
    // swallowing: a small soft bump in the throat slides up and back (a uv warp, so the skin texture moves)
    vec2 ds = (vUv - uSwallow.xy) * vec2(uAspect, 1.0) / uSwallowR;
    float gs = exp(-dot(ds, ds) * 1.6) * uSwallow.z;
    vec4 c = texture2D(uMap, vUv - vec2(0.0, gs * uSwallowR.y * 0.2));
    c.rgb *= 1.0 + gs * 0.05;               // the bump catches a little light
    if (uRipple > 0.0) {
      // brightens what the wet street reflects; dark coats and shoes barely change (no mask needed)
      float rp = ripples(vUv) * uRipple;
      float l0 = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb += (c.rgb * 2.2 + vec3(0.05, 0.06, 0.08)) * rp * smoothstep(0.006, 0.05, l0); // linear light
    }
    vec2 d0 = (vUv - uLightUv) * vec2(uAspect, 1.0); // plate-height units, so wide plates stay round
    float dist = length(d0 * vec2(1.0, 0.4));
    // hide the light baked into the photo; the live 3D light replaces it
    float painted = 1.0 - smoothstep(1.0, 1.6, length(d0 / uMask));
    c.rgb *= 1.0 - painted * uMaskPainted;
    if (uHas2 > 0.5) {
      // second lamp switched off: no dark blob. Inside a wide soft zone (shade + the haze cone under it)
      // only pixels brighter than the room are pulled down to room level, so the shade, wall and
      // bottles keep their texture and the bulb ends up a dim, faintly warm grey.
      vec2 d2 = (vUv - uLightUv2) * vec2(uAspect, 1.0);
      vec2 q2 = (d2 + vec2(0.0, uMask2.y * 2.5)) / (uMask2 * vec2(4.8, 7.5)); // centred a little under the bulb
      float zone2 = 1.0 - smoothstep(0.35, 1.0, length(q2));
      float l2 = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      float cap2 = 0.014;                                    // linear: about the haze-free wall
      vec3 off2 = c.rgb * min(1.0, cap2 / max(l2, 1e-4));
      off2 = mix(vec3(dot(off2, vec3(0.299, 0.587, 0.114))), off2, 0.5); // the yellow drains too
      c.rgb = mix(c.rgb, off2, zone2 * min(1.0, uMaskPainted / 0.85));
    }
    // warm falloff lighting the scene around the source
    float glow = exp(-dist * 6.0) * uLight;
    c.rgb = c.rgb * (uExposure + glow * 1.6 * uLightColor) + uLightColor * glow * 0.04;
    float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
    float win = uHasWin > 0.5 ? texture2D(uWin, vUv).r : 0.0;
    // the room only catches the window's light; the storm outside takes the full flash
    float inside = uHasWin > 0.5 ? 0.35 : 1.0;
    c.rgb += (c.rgb * 2.5 + vec3(0.05, 0.06, 0.09) + lum * 1.5) * uFlash * (0.4 + vUv.y * 0.8) * inside * (1.0 - win);
    if (uHasWin > 0.5) {
      vec2 q = vec2(vUv.x * uAspect, vUv.y);
      float rain = rainLayer(q, 150.0, 0.55, 0.32, 0.35) * 0.55
                 + rainLayer(q, 270.0, 0.8, 0.22, 0.3) * 0.4
                 + rainLayer(q, 460.0, 1.1, 0.14, 0.25) * 0.3;
      vec3 sky = c.rgb * 3.2 + vec3(0.32, 0.37, 0.5) * (0.25 + vUv.y * 0.9) + lum * 2.0;
      c.rgb += sky * uFlash * win;
      c.rgb += vec3(0.55, 0.62, 0.76) * rain * win * (0.24 + uFlash * 0.9);   // rain lights up in the flash
      c.rgb += vec3(0.85, 0.9, 1.0) * bolt(vUv, uBolt.x, uBolt.y, uAspect) * uBolt.z * win * 2.2;
    }
    float e = smoothstep(0.0, uEdge, vUv.x) * smoothstep(0.0, uEdge, 1.0 - vUv.x)
            * smoothstep(0.0, uEdge, vUv.y) * smoothstep(0.0, uEdge, 1.0 - vUv.y);
    gl_FragColor = vec4(c.rgb, uOpacity * e);
    #include <colorspace_fragment>
  }
`

/**
 * 2.5D "spatial photo": a dense plane displaced by a depth map (white = near).
 * Height = size; width follows the image aspect (works for square or 16:9 plates).
 * opacity / exposure / light / flash: functions read every frame.
 * maskPainted: true, or a function (0..1) to dim the light painted into the photo (e.g. lamp switched off).
 * lightMask: [rx, ry] radii of that mask in plate-height units.
 */
export function DepthPlate({
  src,
  depth,
  size = 16,
  depthScale = 2,
  edge = 0.06,
  opacity = () => 1,
  exposure = () => 1,
  light = () => 0,
  flash = () => 0,
  bolt = null, // () => [x uv, seed, strength], with windowMask
  windowMask = null, // texture: white = glass, gets rain streaks + the storm's flash
  lightUv,
  lightColor = '#ffb46b',
  maskPainted = false,
  lightMask = [0.035, 0.0875],
  swallow = null, // () => -1..1, with swallowUv / swallowR
  swallowUv = [0.5, 0.5],
  swallowR = [0.02, 0.04],
  ripple = null, // () => 0..1 strength of rain ripples below floorFrom
  floorFrom = 0.7,
  lightUv2 = null, // second painted lamp (image uv, v down), switched with the first
  lightMask2 = [0.03, 0.03],
  position,
  rotation,
}) {
  const [map, depthMap, winMap] = useTexture([src, depth, windowMask || depth])
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  const mat = useRef()
  const aspect = map.image ? map.image.width / map.image.height : 1

  const uniforms = useMemo(
    () => ({
      uMap: { value: map },
      uDepth: { value: depthMap },
      uDepthScale: { value: depthScale },
      uOpacity: { value: 1 },
      uEdge: { value: edge },
      uExposure: { value: 1 },
      uLight: { value: 0 },
      // lightUv is image-space (v down); GL uv has v up
      uLightUv: { value: new THREE.Vector2(lightUv ? lightUv[0] : 0.5, lightUv ? 1 - lightUv[1] : 0.5) },
      uLightColor: { value: new THREE.Color(lightColor) },
      uMaskPainted: { value: maskPainted === true ? 1 : 0 },
      uMask: { value: new THREE.Vector2(lightMask[0], lightMask[1]) },
      uLightUv2: { value: new THREE.Vector2(lightUv2 ? lightUv2[0] : 0, lightUv2 ? 1 - lightUv2[1] : 0) },
      uMask2: { value: new THREE.Vector2(lightMask2[0], lightMask2[1]) },
      uHas2: { value: lightUv2 ? 1 : 0 },
      uAspect: { value: aspect },
      uFlash: { value: 0 },
      uWin: { value: winMap },
      uHasWin: { value: windowMask ? 1 : 0 },
      uTime: { value: 0 },
      uBolt: { value: new THREE.Vector3(0.5, 0, 0) },
      uSwallow: { value: new THREE.Vector3(swallowUv[0], 1 - swallowUv[1], 0) },
      uSwallowR: { value: new THREE.Vector2(swallowR[0], swallowR[1]) },
      uRipple: { value: 0 },
      uFloor: { value: 1 - floorFrom },
    }),
    [winMap, windowMask, map, depthMap, depthScale, edge, lightUv, lightColor, maskPainted, lightMask, lightUv2, lightMask2, swallowUv, swallowR, floorFrom, aspect],
  )

  useFrame((state) => {
    const o = opacity()
    const u = mat.current.uniforms
    u.uTime.value = state.clock.elapsedTime
    if (bolt) u.uBolt.value.set(...bolt())
    if (swallow) u.uSwallow.value.z = swallow()
    if (ripple) u.uRipple.value = ripple()
    u.uOpacity.value = o
    u.uExposure.value = exposure()
    u.uLight.value = light()
    u.uFlash.value = flash()
    if (typeof maskPainted === 'function') u.uMaskPainted.value = maskPainted()
    mat.current.visible = o > 0.001
  })

  return (
    <mesh renderOrder={-1} position={position} rotation={rotation}>
      <planeGeometry args={[size * aspect, size, Math.round(256 * aspect), 256]} />
      <shaderMaterial
        ref={mat}
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
      />
    </mesh>
  )
}
