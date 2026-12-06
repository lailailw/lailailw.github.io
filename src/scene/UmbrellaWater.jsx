import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { director } from '../scroll'

/*
 * Water on the umbrella, in the umbrella's local space. Gravity is world -y (straight down the screen, the
 * same way the live rain falls), converted into local space each frame, so drops visibly leave the rim.
 *  - impacts: a raindrop streaks in, hits the canopy, leaves a ring and a small crown of droplets
 *    that bounce off and fall back
 *  - run-off: water slides down the valleys between ribs, swells at the rim, then drops off
 * Everything is additive, bright billboards so it catches the light (and the bloom) like wet water.
 * Kinds: 0 = droplet, 1 = ring, 2 = streak (stretched along gravity, as seen on screen).
 * Kind + 10 = drawn a little toward the camera, so beads at the rim are not clipped by the cloth edge.
 */
const SPLASHES = 160
const CROWN = 4
const PER_SPLASH = 2 + CROWN // streak + ring + crown
const FALL_T = 0.12 // s the incoming streak is visible before impact
const RAIN_V = 11 // incoming drop speed (units/s)
const SPLASH_T = 0.32 // s a splash lasts
const G = 9.8
const OUT = new THREE.Vector3(1.04, 1, 1.04)

const vert = /* glsl */ `
  attribute vec3 aPos;
  attribute vec4 aData; // size, alpha, kind, stretch
  uniform vec2 uDown;   // gravity on screen, from the CPU
  varying vec2 vUv;
  varying float vAlpha;
  varying float vKind;
  void main() {
    vec4 mv = modelViewMatrix * vec4(aPos, 1.0);
    float kind = aData.z;
    if (kind > 9.5) { kind -= 10.0; mv.z += 0.3; }
    vec2 q = position.xy;
    float size = aData.x;
    if (kind > 1.5) {
      vec2 side = vec2(-uDown.y, uDown.x);
      mv.xy += side * q.x * size + uDown * q.y * size * aData.w;
    } else {
      mv.xy += q * size;
    }
    vUv = uv;
    vAlpha = aData.y;
    vKind = kind;
    gl_Position = projectionMatrix * mv;
  }
`
const frag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uRain;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vKind;
  void main() {
    float r = length(vUv - 0.5) * 2.0;
    float a;
    if (vKind > 0.5 && vKind < 1.5) a = smoothstep(0.55, 0.8, r) * (1.0 - smoothstep(0.82, 1.0, r)); // ring
    else { a = 1.0 - smoothstep(0.0, 1.0, r); a *= a; }                                                    // drop / streak
    a *= vAlpha * uRain;
    if (a < 0.002) discard;
    gl_FragColor = vec4(uColor * a, a);
  }
`

const hash = (i, n) => {
  const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453
  return x - Math.floor(x)
}

/** canopyPoint(a, k, out) comes from Umbrella.jsx so the water sits exactly on the cloth. */
export function UmbrellaWater({ canopyPoint, ribs, seg, valleysAvoid = () => false }) {
  // run-off lanes: water gathers in the sag between ribs
  const lanes = useMemo(() => {
    const out = []
    for (let r = 0; r < ribs; r++) {
      for (let j = 0; j < 4; j++) {
        const a = (r + 0.5) * seg + (j - 1.5) * seg * 0.07
        // far rim (local -z, top of the overhead shot) falls behind the canopy: skip it
        if (valleysAvoid(a) || Math.sin(a) < -0.2) continue
        out.push({ a, k0: 0.25 + Math.random() * 0.35, phase: Math.random(), period: 1.8 + Math.random() * 2.4 })
      }
    }
    return out
  }, [ribs, seg, valleysAvoid])

  const splash = useMemo(
    () => Array.from({ length: SPLASHES }, () => ({ period: 0.7 + Math.random() * 1.3, phase: Math.random() })),
    [],
  )

  const count = SPLASHES * PER_SPLASH + lanes.length
  const { geometry, material, pos, data } = useMemo(() => {
    const base = new THREE.PlaneGeometry(1, 1)
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    g.setAttribute('position', base.attributes.position)
    g.setAttribute('uv', base.attributes.uv)
    const pos = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    const data = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage)
    g.setAttribute('aPos', pos)
    g.setAttribute('aData', data)
    g.instanceCount = count
    const m = new THREE.ShaderMaterial({
      vertexShader: vert,
      fragmentShader: frag,
      uniforms: { uColor: { value: new THREE.Color('#d6e0f0') }, uRain: { value: 1 }, uDown: { value: new THREE.Vector2(0, -1) } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    })
    return { geometry: g, material: m, pos, data }
  }, [count])

  const v = useMemo(() => new THREE.Vector3(), [])
  const mesh = useRef()
  const down = useMemo(() => new THREE.Vector3(), [])
  const g = useMemo(() => new THREE.Vector3(0, -1, 0), []) // gravity in local space
  const inv = useMemo(() => new THREE.Matrix4(), [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    material.uniforms.uRain.value = director.rain
    if (mesh.current) {
      // world down → umbrella-local (for motion) and → view space (for streak direction)
      g.set(0, -1, 0).transformDirection(inv.copy(mesh.current.matrixWorld).invert())
      down.set(0, -1, 0).transformDirection(state.camera.matrixWorldInverse)
      if (Math.hypot(down.x, down.y) > 1e-3) material.uniforms.uDown.value.set(down.x, down.y).normalize()
    }
    const P = pos.array
    const D = data.array
    let i = 0
    const put = (x, y, z, size, alpha, kind, stretch = 1) => {
      P[i * 3] = x
      P[i * 3 + 1] = y
      P[i * 3 + 2] = z
      D[i * 4] = size
      D[i * 4 + 1] = alpha
      D[i * 4 + 2] = kind
      D[i * 4 + 3] = stretch
      i++
    }

    // ---- impacts ----
    splash.forEach((s, si) => {
      const cyc = t / s.period + s.phase
      const n = Math.floor(cyc)
      const tau = (cyc - n) * s.period - FALL_T // < 0: still falling
      // new spot every cycle; denser toward the rim like real coverage
      const a = hash(si, n) * Math.PI * 2
      const k = 0.1 + Math.sqrt(hash(si + 91, n)) * 0.88
      canopyPoint(a, k, v)
      const lift = 0.012

      // incoming streak
      const d = tau * RAIN_V * 0.5 // < 0: still above the cloth, against gravity
      if (tau < 0) put(v.x + g.x * d, v.y + lift + g.y * d, v.z + g.z * d, 0.014, 0.7, 2, 22)
      else put(0, 0, 0, 0, 0, 2)

      const live = tau >= 0 && tau < SPLASH_T
      const e = live ? tau / SPLASH_T : 1
      // ring
      put(v.x, v.y + lift, v.z, live ? 0.04 + e * 0.17 : 0, live ? (1 - e) * (1 - e) * 1.1 : 0, 1)
      // crown droplets: ballistic, outward + up, fall back onto the cloth
      for (let c = 0; c < CROWN; c++) {
        if (!live) {
          put(0, 0, 0, 0, 0, 0)
          continue
        }
        const ang = hash(si * 7 + c, n) * Math.PI * 2
        const sp = 0.6 + hash(si * 3 + c, n) * 0.7
        const up = 0.9 + hash(si * 5 + c, n) * 0.9
        const fall = 0.5 * G * tau * tau // bounces off the cloth (local up), gravity pulls it down the screen
        put(
          v.x + Math.cos(ang) * sp * tau + g.x * fall,
          v.y + lift + up * tau + g.y * fall,
          v.z + Math.sin(ang) * sp * tau + g.z * fall,
          0.03, (1 - e) * 1.1, 0,
        )
      }
    })

    // ---- run-off: slide down the valley, swell at the rim, drop off ----
    lanes.forEach((l) => {
      const u = (t / l.period + l.phase) % 1
      const slide = 0.55
      const hang = 0.8
      if (u < slide) {
        const s = u / slide
        canopyPoint(l.a, l.k0 + (1 - l.k0) * s * s, v) // accelerates down the cloth
        put(v.x, v.y + 0.01, v.z, 0.028 + s * 0.012, 0.5 + s * 0.4, 10)
      } else if (u < hang) {
        const s = (u - slide) / (hang - slide)
        canopyPoint(l.a, 1, v).multiply(OUT) // just outside the cloth edge, or the canopy hides it
        const sag = 0.02 + s * 0.03
        put(v.x + g.x * sag, v.y + g.y * sag, v.z + g.z * sag, 0.04 + s * 0.02, 1.0, 12, 1 + s * 0.8) // swelling bead
      } else {
        const tau = (u - hang) * l.period
        canopyPoint(l.a, 1, v).multiply(OUT)
        const vel = G * tau
        v.multiplyScalar(1 + tau * 0.12) // carries a little outward as it leaves the rim
        const fall = 0.05 + 0.5 * G * tau * tau
        put(v.x + g.x * fall, v.y + g.y * fall, v.z + g.z * fall, 0.045, 1.0 * (1 - (u - hang) / (1 - hang)), 12, 1.5 + vel * 0.9)
      }
    })

    pos.needsUpdate = true
    data.needsUpdate = true
  })

  return <mesh ref={mesh} geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />
}
