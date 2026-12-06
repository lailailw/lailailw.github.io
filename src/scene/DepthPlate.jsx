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
  uniform float uLight;       // 0..1 practical light level (e.g. lighter flame)
  uniform vec2 uLightUv;
  uniform vec3 uLightColor;
  uniform float uMaskPainted; // 1 = hide the painted light source until uLight rises
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(uMap, vUv);
    vec2 dl = (vUv - uLightUv) * vec2(1.0, 0.4);
    float dist = length(dl);
    // hide the light baked into the photo; the live 3D flame replaces it
    float painted = 1.0 - smoothstep(0.035, 0.085, dist);
    c.rgb *= 1.0 - painted * uMaskPainted;
    // warm falloff lighting the scene around the source
    float glow = exp(-dist * 6.0) * uLight;
    c.rgb = c.rgb * (uExposure + glow * 1.6 * uLightColor) + uLightColor * glow * 0.04;
    float e = smoothstep(0.0, uEdge, vUv.x) * smoothstep(0.0, uEdge, 1.0 - vUv.x)
            * smoothstep(0.0, uEdge, vUv.y) * smoothstep(0.0, uEdge, 1.0 - vUv.y);
    gl_FragColor = vec4(c.rgb, uOpacity * e);
    #include <colorspace_fragment>
  }
`

/**
 * 2.5D "spatial photo": a dense plane displaced by a depth map (white = near).
 * Height = size; width follows the image aspect (works for square or 16:9 plates).
 * opacity: function returning 0..1 each frame.
 */
// eslint-disable-next-line no-unused-vars
export function DepthPlate({ src, depth, size = 16, depthScale = 2, opacity = () => 1, exposure = () => 1, light = () => 0, lightUv, billboard, focus, flameUv, flameBaseUv, mouthUv, ...props }) {
  const [map, depthMap] = useTexture([src, depth])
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
      uEdge: { value: 0.06 },
      uExposure: { value: 1 },
      uLight: { value: 0 },
      // lightUv is image-space (v down); GL uv has v up
      uLightUv: { value: new THREE.Vector2(lightUv ? lightUv[0] : 0.5, lightUv ? 1 - lightUv[1] : 0.5) },
      uLightColor: { value: new THREE.Color('#ffb46b') },
      uMaskPainted: { value: lightUv ? 1 : 0 },
    }),
    [map, depthMap, depthScale, lightUv],
  )

  useFrame(() => {
    const o = opacity()
    const u = mat.current.uniforms
    u.uOpacity.value = o
    u.uExposure.value = exposure()
    u.uLight.value = light()
    mat.current.visible = o > 0.001
  })

  return (
    <mesh renderOrder={-1} {...props}>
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
