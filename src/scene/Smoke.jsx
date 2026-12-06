import * as THREE from 'three'
import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { noiseGLSL } from './noise.glsl'

const vert = /* glsl */ `
  attribute float aSeed;
  uniform float uTime;
  uniform float uLife;
  uniform vec3 uDir;
  uniform float uSpeed;
  uniform float uPuff;       // seconds between exhales (0 = continuous)
  uniform float uSize;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vSeed;
  void main() {
    float life = fract(uTime / uLife + aSeed);
    float birth = uTime - life * uLife;
    // emit only during the exhale part of each breath cycle
    float cycle = uPuff > 0.0 ? fract(birth / uPuff) : 0.5;
    float emit = uPuff > 0.0 ? smoothstep(0.0, 0.05, cycle) * (1.0 - smoothstep(0.3, 0.42, cycle)) : 1.0;
    float s = aSeed * 43.0;
    vec3 drift = vec3(sin(life * 3.0 + s) * 0.6, 0.0, cos(life * 2.0 + s) * 0.3) * life;
    vec3 center = uDir * uSpeed * (1.0 - pow(1.0 - life, 2.0)) * uLife * 0.5 + drift;
    float size = uSize * (0.25 + life * 2.2);
    float rot = s + life * (fract(s) - 0.5) * 2.0;
    vec2 q = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * position.xy * size;
    vec4 mv = modelViewMatrix * vec4(center, 1.0);
    mv.xy += q;
    vUv = uv;
    vSeed = aSeed;
    vAlpha = emit * smoothstep(0.0, 0.08, life) * pow(1.0 - life, 1.6);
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
  ${noiseGLSL}
  void main() {
    vec2 p = vUv - 0.5;
    float r = length(p) * 2.0;
    float n = fbm(vUv * 2.5 + vSeed * 13.0 + vec2(0.0, -uTime * 0.08));
    float wisps = smoothstep(0.35, 0.85, n);
    float a = (1.0 - smoothstep(0.2, 1.0, r)) * wisps * vAlpha * uOpacity;
    gl_FragColor = vec4(uColor, a);
  }
`

/** Billboarded noise-sprite smoke rising from the group origin. */
export function Smoke({
  count = 90,
  life = 7,
  dir = [-0.3, 1, 0.1],
  speed = 1.1,
  puff = 5.5,
  size = 0.9,
  color = '#b8bfcc',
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
        uSpeed: { value: speed },
        uPuff: { value: puff },
        uSize: { value: size },
        uOpacity: { value: 1 },
        uColor: { value: new THREE.Color(color) },
      },
      transparent: true,
      depthWrite: false,
    })
    return { geometry: g, material: m }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count])

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime
    material.uniforms.uOpacity.value = opacity()
  })

  return (
    <group {...props}>
      <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={3} />
    </group>
  )
}
