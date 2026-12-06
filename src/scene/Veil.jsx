import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { noiseGLSL } from './noise.glsl'
import { director } from '../scroll'

const frag = /* glsl */ `
  uniform float uTime;
  uniform float uAmount;
  uniform float uAspect;
  varying vec2 vUv;
  ${noiseGLSL}
  void main() {
    vec2 p = vec2(vUv.x * uAspect, vUv.y) * 2.2;
    float n = fbm(p + vec2(uTime * 0.05, -uTime * 0.12));
    float n2 = fbm(p * 1.7 - vec2(uTime * 0.03, uTime * 0.08) + n);
    // smoke rolls in from the bottom edge first
    float edge = 1.0 - vUv.y * 0.6;
    float cover = uAmount * 1.5 - (1.0 - n2) * 0.9 + edge * 0.25 - 0.2;
    float a = smoothstep(0.0, 0.35, cover);
    vec3 dark = vec3(0.012, 0.014, 0.02);
    vec3 wisp = vec3(0.32, 0.34, 0.4);
    // lit wisps ride the leading edge and drift through the dense middle
    vec3 col = mix(wisp, dark, smoothstep(0.1, 0.9, cover) * (0.75 + 0.25 * n));
    gl_FragColor = vec4(col, a);
  }
`
const vert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }
`

/** Full-screen smoke that covers chapter cuts. Driven by director.veil. */
export function Veil() {
  const mesh = useRef()
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        uniforms: { uTime: { value: 0 }, uAmount: { value: 0 }, uAspect: { value: 1 } },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    [],
  )
  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime
    material.uniforms.uAmount.value = director.veil
    material.uniforms.uAspect.value = state.size.width / state.size.height
    mesh.current.visible = director.veil > 0.001
  })
  return (
    <mesh ref={mesh} material={material} frustumCulled={false} renderOrder={20}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  )
}
