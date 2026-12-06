import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard } from '@react-three/drei'
import { noiseGLSL } from './noise.glsl'

const flameFrag = /* glsl */ `
  uniform float uTime;
  uniform float uLevel;
  uniform float uBend;    // tip offset from the cursor's air (flame half-widths)
  uniform float uGutter;  // 0..1, a fast swipe nearly blows it out
  varying vec2 vUv;
  ${noiseGLSL}
  void main() {
    float lv = max(uLevel * (1.0 - uGutter * 0.45), 0.001);
    float h = vUv.y / lv * (1.0 + abs(uBend) * 0.25);   // grows upward as it catches; leaning shortens it
    float n = fbm(vec2(vUv.x * 6.0, vUv.y * 2.0 - uTime * (3.5 + uGutter * 4.0)));
    float sway = ((n - 0.5) * 0.22 * h + sin(uTime * 7.0 + h * 4.0) * 0.015 * h) * (1.0 + uGutter * 3.0);
    float px = (vUv.x - 0.5) * 2.0;                       // plane is twice the flame width, room to lean
    float x = abs(px - uBend * pow(h, 1.6) * 0.5 + sway);
    float width = 0.2 * pow(max(1.0 - h, 0.0), 0.8) * smoothstep(0.0, 0.1, h);
    float body = 1.0 - smoothstep(width * 0.35, width, x);
    float core = 1.0 - smoothstep(0.0, width * 0.45, x);
    vec3 blue = vec3(0.25, 0.4, 1.0);
    vec3 orange = vec3(1.0, 0.5, 0.12);
    vec3 white = vec3(1.0, 0.93, 0.78);
    vec3 col = mix(orange, white, core * smoothstep(0.05, 0.4, h) * (1.0 - smoothstep(0.55, 0.9, h)));
    col = mix(blue, col, smoothstep(0.02, 0.16, h));
    float a = body * (1.0 - smoothstep(0.75, 1.0, h)) * uLevel * (1.0 - uGutter * 0.35);
    gl_FragColor = vec4(col * a * 2.2, a);
  }
`
const glowFrag = /* glsl */ `
  uniform float uLevel;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float a = exp(-d * 4.0) * uLevel * 0.55;
    gl_FragColor = vec4(vec3(1.0, 0.62, 0.3) * a, a);
  }
`
const vert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`

const sparkVert = /* glsl */ `
  attribute vec3 aVel;
  attribute float aLife;
  uniform float uAge;
  varying float vA;
  void main() {
    float t = uAge;
    vec3 p = position + aVel * t + vec3(0.0, -1.6 * t * t, 0.0);
    vA = clamp(1.0 - t / aLife, 0.0, 1.0) * step(0.0, t);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = 5.0 * vA * (6.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`
const emberVert = /* glsl */ `
  attribute float aAlpha;
  attribute float aSize;
  varying float vA;
  void main() {
    vA = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (6.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`
const sparkFrag = /* glsl */ `
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = (1.0 - smoothstep(0.1, 0.5, d)) * vA;
    gl_FragColor = vec4(vec3(1.0, 0.7, 0.35) * a * 2.0, a);
  }
`

const SPARKS = 36
const EMBERS = 64

/**
 * Lighter flame: shader flame + warm glow + ignition sparks + drifting embers.
 * level(): 0..1 how lit the flame is (drives height and brightness).
 *
 * Play: the cursor is a breath of air. Near the flame it leans away and sways back on a spring;
 * moving past drags it along (wake); a fast swipe makes it gutter (shrink, shudder, dim) and
 * throws a burst of embers, which the cursor keeps pushing around.
 */
export function Flame({ level = () => 1, height = 1.1, ...props }) {
  const group = useRef()
  const flame = useRef()
  const glow = useRef()
  const sparks = useRef()
  const lastLevel = useRef(0)
  const ignitedAt = useRef(-100)

  const sparkGeo = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new Float32Array(SPARKS * 3)
    const vel = new Float32Array(SPARKS * 3)
    const life = new Float32Array(SPARKS)
    for (let i = 0; i < SPARKS; i++) {
      const a = Math.random() * Math.PI * 2
      const s = 0.4 + Math.random() * 1.2
      vel.set([Math.cos(a) * s * 0.6, 0.6 + Math.random() * 1.4, Math.sin(a) * s * 0.3], i * 3)
      life[i] = 0.25 + Math.random() * 0.5
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aVel', new THREE.BufferAttribute(vel, 3))
    g.setAttribute('aLife', new THREE.BufferAttribute(life, 1))
    return g
  }, [])

  const embers = useMemo(() => {
    const g = new THREE.BufferGeometry()
    const pos = new THREE.BufferAttribute(new Float32Array(EMBERS * 3), 3).setUsage(THREE.DynamicDrawUsage)
    const alpha = new THREE.BufferAttribute(new Float32Array(EMBERS), 1).setUsage(THREE.DynamicDrawUsage)
    const size = new THREE.BufferAttribute(new Float32Array(EMBERS), 1)
    for (let i = 0; i < EMBERS; i++) size.array[i] = 4 + Math.random() * 5
    g.setAttribute('position', pos)
    g.setAttribute('aAlpha', alpha)
    g.setAttribute('aSize', size)
    const parts = Array.from({ length: EMBERS }, () => ({ x: 0, y: 0, vx: 0, vy: 0, age: 1, life: 1 }))
    return { g, pos, alpha, parts, next: 0, timer: 0 }
  }, [])

  const mats = useMemo(() => {
    const base = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: vert }
    return {
      flame: new THREE.ShaderMaterial({
        ...base,
        fragmentShader: flameFrag,
        uniforms: { uTime: { value: 0 }, uLevel: { value: 0 }, uBend: { value: 0 }, uGutter: { value: 0 } },
      }),
      glow: new THREE.ShaderMaterial({ ...base, fragmentShader: glowFrag, uniforms: { uLevel: { value: 0 } } }),
      sparks: new THREE.ShaderMaterial({
        ...base,
        vertexShader: sparkVert,
        fragmentShader: sparkFrag,
        uniforms: { uAge: { value: 10 } },
      }),
      embers: new THREE.ShaderMaterial({ ...base, vertexShader: emberVert, fragmentShader: sparkFrag }),
    }
  }, [])

  // cursor → flame-local plane; air physics state
  const air = useMemo(
    () => ({
      ray: new THREE.Raycaster(),
      plane: new THREE.Plane(new THREE.Vector3(0, 0, 1), 0),
      world: new THREE.Vector3(),
      hit: new THREE.Vector3(),
      prev: null,
      vel: new THREE.Vector2(),
      bend: 0,
      bendV: 0,
      gutter: 0,
      lastPtr: new THREE.Vector2(9, 9),
      lastMove: -10,
    }),
    [],
  )

  const spawn = (x, y, burst, vx = 0) => {
    const e = embers.parts[embers.next]
    embers.next = (embers.next + 1) % EMBERS
    e.x = x + (Math.random() - 0.5) * height * 0.08
    e.y = y
    e.vx = vx * 0.3 + (Math.random() - 0.5) * (burst ? 1.6 : 0.35)
    e.vy = (burst ? 0.8 : 0.5) + Math.random() * (burst ? 1.4 : 0.6)
    e.age = 0
    e.life = 0.8 + Math.random() * (burst ? 1.2 : 1.6)
  }

  useFrame((state, dtRaw) => {
    const dt = Math.min(dtRaw, 1 / 30)
    const t = state.clock.elapsedTime
    const raw = level()
    if (lastLevel.current < 0.15 && raw >= 0.15) ignitedAt.current = t
    lastLevel.current = raw
    const lit = raw > 0.001
    flame.current.visible = glow.current.visible = lit

    // ---- the cursor's air ----
    let push = 0
    let wake = 0
    let near = 0
    let hx = 99
    let hy = 99
    if (lit && group.current) {
      group.current.getWorldPosition(air.world)
      air.plane.constant = -air.world.z
      air.ray.setFromCamera(state.pointer, state.camera)
      if (air.ray.ray.intersectPlane(air.plane, air.hit)) {
        group.current.worldToLocal(air.hit)
        hx = air.hit.x
        hy = air.hit.y
        if (!air.lastPtr.equals(state.pointer)) air.lastMove = t
        air.lastPtr.copy(state.pointer)
        const k = 1 - Math.exp(-dt * 10)
        if (air.prev) {
          air.vel.x += (THREE.MathUtils.clamp((hx - air.prev.x) / dt, -20, 20) - air.vel.x) * k
          air.vel.y += (THREE.MathUtils.clamp((hy - air.prev.y) / dt, -20, 20) - air.vel.y) * k
        } else air.prev = new THREE.Vector2()
        air.prev.set(hx, hy)
        if (t - air.lastMove > 0.3) air.vel.multiplyScalar(1 - k) // resting cursor makes no wind

        const dx = hx
        const dy = hy - height * 0.55
        const R = height * 0.75
        near = Math.exp(-(dx * dx + dy * dy) / (R * R))
        const wide = Math.exp(-(dx * dx + dy * dy) / (R * R * 3))
        push = -Math.sign(dx || 1) * near * 0.9 // lean away from the cursor
        wake = air.vel.x * 0.12 * wide // dragged along by its motion
        // a fast pass through the flame makes it gutter
        const speed = air.vel.length() * wide
        air.gutter = Math.max(air.gutter, THREE.MathUtils.clamp((speed - 2.5) / 9, 0, 0.85))
      }
    }
    air.gutter *= Math.exp(-dt * 1.4)
    // spring: overshoots a little and settles, like a real flame recovering
    const target = THREE.MathUtils.clamp(push + wake, -1.4, 1.4)
    air.bendV += ((target - air.bend) * 70 - air.bendV * 9) * dt
    air.bend += air.bendV * dt

    const flick = 0.92 + Math.sin(t * 23) * 0.04 + Math.sin(t * 37.3) * 0.03
    const lv = raw * flick * (1 - air.gutter * 0.25 * (0.6 + 0.4 * Math.sin(t * 41)))
    mats.flame.uniforms.uTime.value = t
    mats.flame.uniforms.uLevel.value = lv
    mats.flame.uniforms.uBend.value = air.bend
    mats.flame.uniforms.uGutter.value = air.gutter
    mats.glow.uniforms.uLevel.value = lv * (1 - air.gutter * 0.4)
    glow.current.position.x = air.bend * height * 0.18
    mats.sparks.uniforms.uAge.value = t - ignitedAt.current

    // ---- embers: a few always drift off the tip; a swipe throws a burst ----
    const tipX = air.bend * height * 0.3
    const tipY = height * 0.85 * raw
    if (lit && raw > 0.5) {
      embers.timer -= dt
      if (embers.timer <= 0) {
        spawn(tipX, tipY, false, air.vel.x)
        embers.timer = 0.25 + Math.random() * 0.5
      }
      if (air.gutter > 0.25 && Math.random() < air.gutter * 0.9) spawn(tipX, tipY * 0.8, true, air.vel.x)
    }
    const P = embers.pos.array
    const A = embers.alpha.array
    embers.parts.forEach((e, i) => {
      e.age += dt / e.life
      if (e.age < 1) {
        // cursor air: blown away from it and carried by its motion
        const dx = e.x - hx
        const dy = e.y - hy
        const f = Math.exp(-(dx * dx + dy * dy) / (height * height * 0.25))
        const inv = 1 / (Math.hypot(dx, dy) + 0.05)
        e.vx += (dx * inv * 3 + air.vel.x * 0.9) * f * dt
        e.vy += (dy * inv * 3 + air.vel.y * 0.9) * f * dt
        e.vy += 0.6 * dt // hot: keeps rising
        e.vx += Math.sin(t * 3 + i) * 0.4 * dt // flutter
        e.vx *= 1 - dt * 0.8
        e.vy *= 1 - dt * 0.6
        e.x += e.vx * dt
        e.y += e.vy * dt
      }
      P[i * 3] = e.x
      P[i * 3 + 1] = e.y
      P[i * 3 + 2] = 0.02
      A[i] = e.age < 1 ? Math.sin(e.age * Math.PI) ** 0.6 * (0.7 + 0.3 * Math.sin(t * 20 + i)) * Math.min(raw * 2, 1) : 0
    })
    embers.pos.needsUpdate = true
    embers.alpha.needsUpdate = true
  })

  return (
    <group ref={group} {...props}>
      <Billboard lockX lockZ>
        <mesh ref={glow} position={[0, height * 0.35, -0.01]} material={mats.glow} renderOrder={3}>
          <planeGeometry args={[height * 2.6, height * 2.6]} />
        </mesh>
        <mesh ref={flame} position={[0, height * 0.5, 0]} material={mats.flame} renderOrder={4}>
          <planeGeometry args={[height * 1.2, height]} />
        </mesh>
      </Billboard>
      <points ref={sparks} geometry={sparkGeo} material={mats.sparks} frustumCulled={false} renderOrder={4} />
      <points geometry={embers.g} material={mats.embers} frustumCulled={false} renderOrder={4} />
    </group>
  )
}
