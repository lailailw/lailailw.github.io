import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard } from '@react-three/drei'
import { noiseGLSL } from './noise.glsl'

const flameFrag = /* glsl */ `
  uniform float uTime;
  uniform float uLevel;
  varying vec2 vUv;
  ${noiseGLSL}
  void main() {
    float h = vUv.y / max(uLevel, 0.001);           // grows upward as it catches
    float n = fbm(vec2(vUv.x * 3.0, vUv.y * 2.0 - uTime * 3.5));
    float sway = (n - 0.5) * 0.22 * h + sin(uTime * 7.0 + h * 4.0) * 0.015 * h;
    float x = abs(vUv.x - 0.5 + sway);
    float width = 0.2 * pow(max(1.0 - h, 0.0), 0.8) * smoothstep(0.0, 0.1, h);
    float body = 1.0 - smoothstep(width * 0.35, width, x);
    float core = 1.0 - smoothstep(0.0, width * 0.45, x);
    vec3 blue = vec3(0.25, 0.4, 1.0);
    vec3 orange = vec3(1.0, 0.5, 0.12);
    vec3 white = vec3(1.0, 0.93, 0.78);
    vec3 col = mix(orange, white, core * smoothstep(0.05, 0.4, h) * (1.0 - smoothstep(0.55, 0.9, h)));
    col = mix(blue, col, smoothstep(0.02, 0.16, h));
    float a = body * (1.0 - smoothstep(0.75, 1.0, h)) * uLevel;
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
const sparkFrag = /* glsl */ `
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = (1.0 - smoothstep(0.1, 0.5, d)) * vA;
    gl_FragColor = vec4(vec3(1.0, 0.7, 0.35) * a * 2.0, a);
  }
`

const SPARKS = 36

/**
 * Lighter flame: shader flame + warm glow + ignition sparks.
 * level(): 0..1 how lit the flame is (drives height and brightness).
 */
export function Flame({ level = () => 1, height = 1.1, ...props }) {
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

  const mats = useMemo(() => {
    const base = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: vert }
    return {
      flame: new THREE.ShaderMaterial({ ...base, fragmentShader: flameFrag, uniforms: { uTime: { value: 0 }, uLevel: { value: 0 } } }),
      glow: new THREE.ShaderMaterial({ ...base, fragmentShader: glowFrag, uniforms: { uLevel: { value: 0 } } }),
      sparks: new THREE.ShaderMaterial({
        ...base,
        vertexShader: sparkVert,
        fragmentShader: sparkFrag,
        uniforms: { uAge: { value: 10 } },
      }),
    }
  }, [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const raw = level()
    // flicker once lit
    const lv = raw * (0.92 + Math.sin(t * 23) * 0.04 + Math.sin(t * 37.3) * 0.03)
    if (lastLevel.current < 0.15 && raw >= 0.15) ignitedAt.current = t
    lastLevel.current = raw
    mats.flame.uniforms.uTime.value = t
    mats.flame.uniforms.uLevel.value = lv
    mats.glow.uniforms.uLevel.value = lv
    mats.sparks.uniforms.uAge.value = t - ignitedAt.current
    flame.current.visible = glow.current.visible = raw > 0.001
  })

  return (
    <group {...props}>
      <Billboard lockX lockZ>
        <mesh ref={glow} position={[0, height * 0.35, -0.01]} material={mats.glow} renderOrder={3}>
          <planeGeometry args={[height * 2.6, height * 2.6]} />
        </mesh>
        <mesh ref={flame} position={[0, height * 0.5, 0]} material={mats.flame} renderOrder={4}>
          <planeGeometry args={[height * 0.6, height]} />
        </mesh>
      </Billboard>
      <points ref={sparks} geometry={sparkGeo} material={mats.sparks} frustumCulled={false} renderOrder={4} />
    </group>
  )
}
