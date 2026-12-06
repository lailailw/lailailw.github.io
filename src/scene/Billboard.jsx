import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { content } from '../content'

/** Additive neon overlay on the billboard in shot 01: shows your name, flickers. */
export function Billboard({ opacity = () => 1, ...props }) {
  const mat = useRef()
  const texture = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 512
    const g = c.getContext('2d')
    g.fillStyle = 'rgba(140,170,220,0.10)'
    g.fillRect(0, 0, 256, 512)
    for (let y = 0; y < 512; y += 3) {
      g.fillStyle = 'rgba(0,0,0,0.25)'
      g.fillRect(0, y, 256, 1)
    }
    g.textAlign = 'center'
    g.fillStyle = '#dfe8ff'
    g.shadowColor = '#9fc2ff'
    g.shadowBlur = 12
    g.font = '600 30px Inter, sans-serif'
    g.fillText(content.name.toUpperCase(), 128, 440)
    g.font = '300 17px Inter, sans-serif'
    g.fillText(content.role.toUpperCase(), 128, 470)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    // mostly steady, occasional stutter
    const flicker = Math.sin(t * 37) > 0.97 || Math.sin(t * 3.1 + 1) > 0.995 ? 0.25 : 1
    mat.current.opacity = opacity() * flicker * (0.85 + Math.sin(t * 2) * 0.05)
  })

  return (
    <mesh {...props} renderOrder={1}>
      <planeGeometry args={[2.2, 4.4]} />
      <meshBasicMaterial
        ref={mat}
        map={texture}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        toneMapped={false}
      />
    </mesh>
  )
}
