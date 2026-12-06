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
  uniform float uFlash;       // lightning: lifts the bright window area most
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(uMap, vUv);
    vec2 d0 = (vUv - uLightUv) * vec2(uAspect, 1.0); // plate-height units, so wide plates stay round
    float dist = length(d0 * vec2(1.0, 0.4));
    // hide the light baked into the photo; the live 3D light replaces it
    float painted = 1.0 - smoothstep(1.0, 1.6, length(d0 / uMask));
    c.rgb *= 1.0 - painted * uMaskPainted;
    // warm falloff lighting the scene around the source
    float glow = exp(-dist * 6.0) * uLight;
    c.rgb = c.rgb * (uExposure + glow * 1.6 * uLightColor) + uLightColor * glow * 0.04;
    float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
    c.rgb += (c.rgb * 2.5 + vec3(0.05, 0.06, 0.09) + lum * 1.5) * uFlash * (0.4 + vUv.y * 0.8);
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
  lightUv,
  lightColor = '#ffb46b',
  maskPainted = false,
  lightMask = [0.035, 0.0875],
  position,
  rotation,
}) {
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
      uEdge: { value: edge },
      uExposure: { value: 1 },
      uLight: { value: 0 },
      // lightUv is image-space (v down); GL uv has v up
      uLightUv: { value: new THREE.Vector2(lightUv ? lightUv[0] : 0.5, lightUv ? 1 - lightUv[1] : 0.5) },
      uLightColor: { value: new THREE.Color(lightColor) },
      uMaskPainted: { value: maskPainted === true ? 1 : 0 },
      uMask: { value: new THREE.Vector2(lightMask[0], lightMask[1]) },
      uAspect: { value: aspect },
      uFlash: { value: 0 },
    }),
    [map, depthMap, depthScale, edge, lightUv, lightColor, maskPainted, lightMask, aspect],
  )

  useFrame(() => {
    const o = opacity()
    const u = mat.current.uniforms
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
