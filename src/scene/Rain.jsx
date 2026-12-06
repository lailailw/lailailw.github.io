import * as THREE from 'three'
import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { director } from '../scroll'

const vertexShader = /* glsl */ `
  attribute vec3 aOffset;
  attribute float aSpeed;
  uniform float uTime;
  uniform vec3 uBox;
  uniform vec3 uCam;
  varying float vY;
  varying float vFade;
  void main() {
    vec3 o = aOffset;
    o.y -= uTime * aSpeed;
    // tile the volume around the camera so rain never runs out
    vec3 c = uCam + mod(o - uCam + uBox * 0.5, uBox) - uBox * 0.5;
    float len = 0.25 + aSpeed * 0.02;
    vec3 p = c + vec3(position.x * 0.010 + position.y * 0.05, position.y * len, 0.0);
    vY = position.y + 0.5;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float z = -mv.z;
    vFade = smoothstep(0.15, 1.5, z) * (1.0 - smoothstep(8.0, 14.0, z));
    gl_Position = projectionMatrix * mv;
  }
`

const fragmentShader = /* glsl */ `
  uniform float uIntensity;
  varying float vY;
  varying float vFade;
  void main() {
    float a = vY * vY * vFade * uIntensity;
    gl_FragColor = vec4(vec3(0.72, 0.78, 0.88) * a, a);
  }
`

/** Instanced rain streaks that follow the camera. */
export function Rain({ count = 9000, box = [20, 14, 20], intensity = 0.35 }) {
  const { geometry, material } = useMemo(() => {
    const base = new THREE.PlaneGeometry(1, 1)
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    g.setAttribute('position', base.attributes.position)
    g.setAttribute('uv', base.attributes.uv)
    const offsets = new Float32Array(count * 3)
    const speeds = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      offsets[i * 3] = Math.random() * box[0]
      offsets[i * 3 + 1] = Math.random() * box[1]
      offsets[i * 3 + 2] = Math.random() * box[2]
      speeds[i] = 9 + Math.random() * 5
    }
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(offsets, 3))
    g.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speeds, 1))
    g.instanceCount = count
    const m = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        uTime: { value: 0 },
        uBox: { value: new THREE.Vector3(...box) },
        uCam: { value: new THREE.Vector3() },
        uIntensity: { value: intensity },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    return { geometry: g, material: m }
  }, [count, box, intensity])

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime
    material.uniforms.uCam.value.copy(state.camera.position)
    material.uniforms.uIntensity.value = intensity * director.rain
  })

  return <mesh geometry={geometry} material={material} frustumCulled={false} renderOrder={2} />
}
