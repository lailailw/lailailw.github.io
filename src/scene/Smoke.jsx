import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { noiseGLSL } from './noise.glsl'

/*
 * Exhaled smoke, roughly how the real thing behaves:
 *  1. jet:      leaves the lips as a soft jet that loses speed fast (drag: x = v·tau·(1 - e^(-t/tau)))
 *  2. billow:   once slow, it diffuses: puffs grow ~ sqrt(age) and thin out as they grow
 *  3. drift:    warm smoke rises gently and is pushed by a light breeze, curling as it goes
 * The cursor parts the smoke and drags a wake; the push fades once the cursor rests.
 * Each breath is a short strong exhale with a soft tail, plus a faint trickle between breaths,
 * so the mouth never "switches off". Sprites start spread across the lips (not one point) and
 * low-alpha, which keeps the source from stacking into a bright blob.
 */
const vert = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uLife;
  uniform vec3 uDir;
  uniform vec3 uWind;
  uniform float uSpeed;
  uniform float uTau;
  uniform float uBuoy;
  uniform float uSpread;
  uniform float uTurb;
  uniform float uPuff;       // seconds per breath (0 = continuous)
  uniform float uSize;
  uniform float uDensity;
  uniform vec2 uPtr;         // cursor on the smoke plane (group-local)
  uniform vec2 uPtrVel;      // smoothed cursor velocity (units/s)
  uniform float uPtrR;       // reach of the cursor
  uniform float uPush;
  uniform float uPtrOn;      // 0..1, fades out when the cursor rests
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vAge;
  void main() {
    float life = fract(uTime / uLife + aSeed);
    float t = life * uLife;                    // age in seconds
    float birth = uTime - t;
    float s = aSeed * 43.0;

    // breath: strong exhale with a soft tail, faint trickle in between
    float c = uPuff > 0.0 ? fract(birth / uPuff) : 0.1;
    float exhale = smoothstep(0.0, 0.05, c) * (1.0 - smoothstep(0.16, 0.42, c));
    float emit = uPuff > 0.0 ? max(exhale, 0.1) : 1.0;

    // direction: cone around uDir
    float ang = (fract(s * 1.7) - 0.5) * uSpread;
    vec3 d = vec3(uDir.x * cos(ang) - uDir.y * sin(ang), uDir.x * sin(ang) + uDir.y * cos(ang), uDir.z);
    float force = mix(0.35, 1.0, exhale);       // trickle leaves slowly
    float jet = uSpeed * force * uTau * (1.0 - exp(-t / uTau));
    vec3 origin = vec3((fract(s * 3.1) - 0.5) * 0.35, (fract(s * 5.3) - 0.5) * 0.12, 0.0); // across the lips
    vec3 rise = vec3(0.0, uBuoy * t * t * 0.5 / (1.0 + t * 0.35), 0.0);
    vec3 curl = vec3(
      sin(t * 0.9 + s) * 0.5 + sin(t * 0.37 + s * 2.0) * 0.8,
      sin(t * 0.7 + s * 3.0) * 0.4,
      cos(t * 0.5 + s) * 0.5
    ) * (t / uLife) * uTurb;
    vec3 center = origin + d * jet + rise + uWind * t + curl;

    // cursor: parts the smoke around it and drags a wake behind it. Older smoke is
    // lighter and slower, so it gets pushed further than the fresh jet.
    vec2 dp = center.xy - uPtr;
    float f = exp(-dot(dp, dp) / (uPtrR * uPtrR)) * uPtrOn;
    float give = 0.25 + life * 1.1;
    vec2 away = dp / (length(dp) + 0.15);
    center.xy += (away * uPush + uPtrVel * 0.35 + vec2(-dp.y, dp.x) * 0.25) * f * give;

    float grow = 0.2 + 2.8 * sqrt(life);        // thin stream at the lips, broad later
    float size = uSize * grow;
    float rot = s + t * (fract(s) - 0.5) * 0.25;  // slow tumble
    vec2 q = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * position.xy * size;
    vec4 mv = modelViewMatrix * vec4(center, 1.0);
    mv.xy += q;

    float thin = 0.2 / grow;                    // same smoke spread over a bigger puff
    vUv = uv;
    vSeed = aSeed;
    vAge = life;
    vAlpha = uDensity * emit * force * smoothstep(0.0, 0.05, life) * (1.0 - smoothstep(0.5, 1.0, life)) * (0.3 + 0.7 * thin);
    gl_Position = projectionMatrix * mv;
  }
`
const frag = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uColor;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  varying float vAge;
  ${noiseGLSL}
  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;
    // domain-warped noise → curling structure; ridges of it → thin filaments (fresh smoke),
    // which relax into broad soft haze as the puff ages
    vec2 q = vUv * mix(2.6, 1.6, vAge) + vec2(vSeed * 17.0, vSeed * 9.0);
    float tt = uTime * 0.04;
    vec2 warp = vec2(fbm(q * 0.9 + tt), fbm(q * 0.9 + 5.2 - tt)) - 0.5;
    float n = fbm(q + warp * mix(2.2, 1.2, vAge));
    float ridge = 1.0 - abs(n * 2.0 - 1.0);
    float filaments = pow(smoothstep(0.62, 1.0, ridge), mix(3.0, 1.6, vAge));
    float haze = smoothstep(0.45, 0.85, n) * 0.12;
    float body = filaments + haze * vAge;
    // ragged outline instead of a round sprite edge
    float edgeR = r + (fbm(q * 1.3 - tt) - 0.5) * 0.9;
    float a = (1.0 - smoothstep(0.2, 0.95, edgeR)) * body * vAlpha * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`

/** Billboarded noise-sprite smoke from the group origin (see notes above). */
export function Smoke({
  count = 150,
  life = 10,
  dir = [-0.75, 0.65, 0.15],
  wind = [-0.22, 0.04, 0],
  speed = 3,
  tau = 0.9,
  buoy = 0.32,
  spread = 0.7,
  turb = 1.2,
  puff = 6,
  size = 1.5,
  density = 0.55,
  reach = 1.8, // cursor influence radius (world units)
  push = 1.1,
  color = '#a7afbd',
  opacity = () => 1,
  ...props
}) {
  const { geometry, material } = useMemo(() => {
    const base = new THREE.PlaneGeometry(1, 1)
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    g.setAttribute('position', base.attributes.position)
    g.setAttribute('uv', base.attributes.uv)
    const seeds = new Float32Array(count)
    for (let i = 0; i < count; i++) seeds[i] = Math.random()
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1))
    g.instanceCount = count
    const m = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: {
        uTime: { value: 0 },
        uLife: { value: life },
        uDir: { value: new THREE.Vector3(...dir).normalize() },
        uWind: { value: new THREE.Vector3(...wind) },
        uSpeed: { value: speed },
        uTau: { value: tau },
        uBuoy: { value: buoy },
        uSpread: { value: spread },
        uTurb: { value: turb },
        uPuff: { value: puff },
        uSize: { value: size },
        uDensity: { value: density },
        uPtr: { value: new THREE.Vector2(999, 999) },
        uPtrOn: { value: 0 },
        uPtrVel: { value: new THREE.Vector2() },
        uPtrR: { value: reach },
        uPush: { value: push },
        uOpacity: { value: 1 },
        uColor: { value: new THREE.Color(color) },
      },
      transparent: true,
      depthWrite: false,
    })
    return { geometry: g, material: m }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count])

  const group = useRef()
  const ptr = useMemo(
    () => ({
      ray: new THREE.Raycaster(),
      plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
      hit: new THREE.Vector3(),
      world: new THREE.Vector3(),
      prev: null,
      vel: new THREE.Vector2(),
      lastMove: 0,
      last: new THREE.Vector2(),
    }),
    [],
  )

  useFrame((state, dt) => {
    const u = material.uniforms
    if (import.meta.env.DEV) window.__smoke = u
    u.uTime.value = state.clock.elapsedTime
    const o = opacity()
    u.uOpacity.value = o
    if (o <= 0.001 || !group.current) return

    // cursor → point on the plane through the smoke origin, in group-local space
    group.current.getWorldPosition(ptr.world)
    ptr.plane.constant = -ptr.world.z
    ptr.ray.setFromCamera(state.pointer, state.camera)
    if (!ptr.ray.ray.intersectPlane(ptr.plane, ptr.hit)) return
    group.current.worldToLocal(ptr.hit)

    const moved = !ptr.last.equals(state.pointer)
    ptr.last.copy(state.pointer)
    if (moved) ptr.lastMove = state.clock.elapsedTime
    const k = 1 - Math.exp(-dt * 6)
    if (ptr.prev) {
      // velocity eases toward the cursor's, then dies away once it stops
      const vx = (ptr.hit.x - ptr.prev.x) / Math.max(dt, 1e-3)
      const vy = (ptr.hit.y - ptr.prev.y) / Math.max(dt, 1e-3)
      ptr.vel.x += (THREE.MathUtils.clamp(vx, -12, 12) - ptr.vel.x) * k
      ptr.vel.y += (THREE.MathUtils.clamp(vy, -12, 12) - ptr.vel.y) * k
    } else ptr.prev = new THREE.Vector2()
    ptr.prev.set(ptr.hit.x, ptr.hit.y)
    u.uPtrVel.value.copy(ptr.vel)
    // ease the push point toward the cursor so the smoke flows aside instead of jumping;
    // after the cursor rests for a while its influence fades and the smoke closes back in
    if (u.uPtrOn.value < 0.01) u.uPtr.value.set(ptr.hit.x, ptr.hit.y) // no sweep when (re)starting
    else {
      u.uPtr.value.x += (ptr.hit.x - u.uPtr.value.x) * k
      u.uPtr.value.y += (ptr.hit.y - u.uPtr.value.y) * k
    }
    const active = state.clock.elapsedTime - ptr.lastMove < 2.5 ? 1 : 0
    u.uPtrOn.value += (active - u.uPtrOn.value) * (active ? k : 1 - Math.exp(-dt * 0.8))
  })

  return (
    <group ref={group} {...props}>
      <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />
    </group>
  )
}
