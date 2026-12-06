import * as THREE from 'three'
import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { scroll, director } from '../scroll'
import { PLATE1, UMBRELLA, PLATE3, PLATE4, PLATE5, uvToWorld } from './layout'
import { CUTS, CITY, chapterAt, veilAt } from './timeline'

const { damp, smoothstep, lerp, clamp } = THREE.MathUtils
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const ease = (u) => u * u * (3 - 2 * u)

/** Distance at which a plate (size tall, size*plateAspect wide) just covers the viewport. */
function coverDistance(size, plateAspect, viewAspect, fovDeg) {
  const tan = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2)
  return Math.min((size * plateAspect) / (2 * tan * viewAspect), size / (2 * tan))
}

/**
 * Scroll-driven camera.
 * city:    hero → push into the umbrella → over the canopy → under the brim → his face
 * lighter: slow dolly toward the flame
 * exhale:  drift up with the smoke
 */
export function CameraRig() {
  const { camera, size } = useThree()
  const aspect = size.width / size.height
  const plate1 = useTexture(PLATE1.src) // cached; only read for its aspect
  const plateAspect = plate1.image.width / plate1.image.height

  const city = useMemo(() => {
    const cover = coverDistance(PLATE1.size, plateAspect, aspect, camera.fov) * 0.92
    const [ux, uy, uz] = UMBRELLA.position
    const apexY = uy + UMBRELLA.height
    const rimFront = uz - UMBRELLA.radius
    const [fx, fy, fz] = PLATE3.focus
    const pos = new THREE.CatmullRomCurve3(
      [
        V(0, 1.0, cover),
        V(ux * 0.6, 0.7, cover * 0.45),
        V(ux, apexY + 0.9, 1.2),
        V(ux, apexY + 1.0, uz + 0.6),
        V(ux, uy - 0.7, rimFront - 0.5),
        V(ux, uy - 0.6, rimFront + 0.45),
      ],
      false,
      'centripetal',
    )
    const tgt = new THREE.CatmullRomCurve3(
      [V(0, 1.0, 0), V(ux, 0.3, 0), V(ux, apexY, uz), V(ux, uy, uz - 1.5), V(fx, fy, fz), V(fx, fy, fz)],
      false,
      'centripetal',
    )
    return { pos, tgt }
  }, [aspect, plateAspect, camera.fov])

  const shots = useMemo(() => {
    const d4 = coverDistance(PLATE4.size, 1, aspect, camera.fov) * 0.88
    const d5 = coverDistance(PLATE5.size, 1, aspect, camera.fov) * 0.95
    return { d4, d5, flame: V(...uvToWorld(PLATE4, PLATE4.flameUv)) }
  }, [aspect, camera.fov])

  const tmp = useMemo(() => ({ p: V(0, 0, 0), t: V(0, 0, 0), m: new THREE.Vector2() }), [])

  useFrame((state, dt) => {
    let next = damp(scroll.current, scroll.target, 3.5, dt)
    // near a cut, slow down so a big jump (End key, scrollbar drag) can't skip past the smoke veil
    const step = next - scroll.current
    const nearCut = CUTS.some((c) => Math.min(scroll.current, next) < c + 0.03 && Math.max(scroll.current, next) > c - 0.03)
    if (nearCut && Math.abs(step) > 0.004) next = scroll.current + Math.sign(step) * 0.004
    scroll.current = next
    const p = scroll.current
    const chapter = chapterAt(p)
    director.chapter = chapter
    director.veil = veilAt(p)
    let amp = 0.35

    if (chapter === 'city') {
      const t = smoothstep(p, CITY.travelFrom, CITY.travelTo)
      director.t = t
      director.local = p / CUTS[0]
      director.rain = 1
      // getPoint (not getPointAt): equal time per segment, so the short umbrella moves get screen time
      city.pos.getPoint(t, tmp.p)
      city.tgt.getPoint(t, tmp.t)
      director.camZ = tmp.p.z
      // strong on still shots, gentle while flying near the umbrella
      amp = lerp(0.45, 0.08, Math.sin(Math.PI * t)) * (t > 0.95 ? 1.4 : 1)
    } else if (chapter === 'lighter') {
      const u = clamp((p - CUTS[0]) / (CUTS[1] - CUTS[0]), 0, 1)
      director.local = u
      director.rain = 0 // indoors
      const [bx, by] = PLATE4.position
      const e = ease(u)
      tmp.p.set(bx + lerp(-0.4, 0.9, e), by + lerp(-0.2, 0.6, e), shots.d4 * lerp(1.0, 0.68, e))
      tmp.t.set(lerp(bx, shots.flame.x * 0.55 + bx * 0.45, e), lerp(by, shots.flame.y * 0.6, e), 0)
      amp = 0.3
    } else {
      const u = clamp((p - CUTS[1]) / (1 - CUTS[1]), 0, 1)
      director.local = u
      director.rain = 0.45
      const [bx, by] = PLATE5.position
      const e = ease(u)
      // widescreen shows only a band of the square plate: start on the mouth, rise with the smoke
      tmp.p.set(bx + lerp(0.3, -0.5, e), by + lerp(1.2, 3.0, e), shots.d5 * lerp(1.0, 0.86, e))
      tmp.t.set(bx + lerp(0.1, -0.9, e), by + lerp(1.5, 3.4, e), 0)
      amp = 0.4
    }

    tmp.m.x = damp(tmp.m.x, state.pointer.x, 2.5, dt)
    tmp.m.y = damp(tmp.m.y, state.pointer.y, 2.5, dt)
    camera.position.set(tmp.p.x + tmp.m.x * amp, tmp.p.y + tmp.m.y * amp * 0.6, tmp.p.z)
    camera.lookAt(tmp.t)
  })

  return null
}
