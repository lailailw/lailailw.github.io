import * as THREE from 'three'
import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { scroll, director } from '../scroll'
import { ui } from '../ui/store'
import { PLATE1, UMBRELLA, CITY_END, PLATE3, PLATE9, PLATE4, PLATE5, PLATE6, PLATE8, uvToWorld } from './layout'
import { CUTS, CITY, ROOM_INTERACTIVE, chapterAt, localIn, veilAt } from './timeline'

const { damp, smoothstep, lerp } = THREE.MathUtils
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const ease = (u) => u * u * (3 - 2 * u)

/** Distance at which a plate (size tall, size*plateAspect wide) just covers the viewport. */
function coverDistance(size, plateAspect, viewAspect, fovDeg) {
  const tan = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2)
  return Math.min((size * plateAspect) / (2 * tan * viewAspect), size / (2 * tan))
}

/**
 * Scroll-driven camera, one move per chapter.
 * city:    panel 1 wide → push in → overhead (panel 2) → dive through the canopy → his face (panel 3)
 * lighter: slow dolly toward the flame
 * exhale:  drift up with the smoke
 * desk:    push toward the monitor
 * room:    settle into the wide AFK shot, then free mouse-look
 */
export function CameraRig() {
  const { camera, size } = useThree()
  const aspect = size.width / size.height
  const plate1 = useTexture(PLATE1.src) // cached; only read for its aspect
  const plateAspect = plate1.image.width / plate1.image.height

  const city = useMemo(() => {
    const cover = coverDistance(PLATE1.size, plateAspect, aspect, camera.fov) * 0.92
    const [ux, uy, uz] = UMBRELLA.position
    const [ex, ey, ez] = CITY_END
    const [fx, fy, fz] = PLATE3.focus
    const pos = new THREE.CatmullRomCurve3(
      [
        V(0, 1.0, cover), // panel 1 wide
        V(ux * 0.7, 0.6, cover * 0.45), // push toward him
        V(ux, uy + 0.3, 1.0), // dissolve into the overhead shot
        V(ux + 0.5, uy + 0.5, uz + 3.9), // hover over the wet canopy
        V(ex, uy + 0.2, uz + 0.2), // dive through the fabric, beside the shaft
        V(ex, ey, ez), // under the brim
      ],
      false,
      'centripetal',
    )
    const tgt = new THREE.CatmullRomCurve3(
      [V(0, 1.0, 0), V(ux, uy, 0), V(ux, uy, uz), V(ux, uy + 0.3, uz + 0.8), V(fx, fy, fz), V(fx, fy, fz)],
      false,
      'centripetal',
    )
    return { pos, tgt }
  }, [aspect, plateAspect, camera.fov])

  const shots = useMemo(() => {
    const d = (plate, k) => coverDistance(plate.size, 1, aspect, camera.fov) * k
    return {
      d4: d(PLATE4, 0.88),
      d5: d(PLATE5, 0.95),
      d6: d(PLATE6, 0.86),
      d8: d(PLATE8, 0.9),
      flame: V(...uvToWorld(PLATE4, PLATE4.flameUv)),
    }
  }, [aspect, camera.fov])

  const tmp = useMemo(() => ({ p: V(0, 0, 0), t: V(0, 0, 0), m: new THREE.Vector2() }), [])
  // contact outro: smoke rises, cut to panel 9 while covered, smoke clears (and the same on the way back)
  const cut = useMemo(() => ({ shown: false, veil: 0, since: 0 }), [])

  useFrame((state, dt) => {
    let next = damp(scroll.current, scroll.target, 3.5, dt)
    // near a cut, slow down so a big jump (End key, scrollbar drag) can't skip past the smoke veil
    const step = next - scroll.current
    const nearCut = CUTS.some((c) => Math.min(scroll.current, next) < c + 0.03 && Math.max(scroll.current, next) > c - 0.03)
    if (nearCut && Math.abs(step) > 0.004) next = scroll.current + Math.sign(step) * 0.004
    scroll.current = next
    const p = scroll.current

    const ch = chapterAt(p)
    const u = localIn(ch, p)
    const e = ease(u)
    director.chapter = ch.id
    director.local = u
    let amp = 0.35

    const want = ui.panel === 'contact'
    if (want !== cut.shown) {
      cut.veil = Math.min(1, cut.veil + dt / 0.45)
      if (cut.veil >= 1) {
        cut.shown = want
        cut.since = state.clock.elapsedTime
      }
    } else cut.veil = Math.max(0, cut.veil - dt / 0.7)
    director.veil = Math.max(veilAt(p), cut.veil)
    director.contact = cut.shown

    if (cut.shown) {
      director.rain = 1
      const [fx, fy, fz] = PLATE9.focus
      const k = ease(Math.min((state.clock.elapsedTime - cut.since) / 14, 1)) // slow push-in
      tmp.p.set(fx + lerp(-0.3, 0.4, k), fy + lerp(-0.2, 0.1, k), fz + lerp(PLATE9.dist[0], PLATE9.dist[1], k))
      tmp.t.set(fx + lerp(0, 0.5, k), fy + 0.2, fz)
      amp = 0.35
    } else if (ch.id === 'city') {
      const t = smoothstep(u, CITY.travelFrom, CITY.travelTo)
      director.t = t
      director.rain = 1
      // getPoint (not getPointAt): equal time per segment, so the short umbrella moves get screen time
      city.pos.getPoint(t, tmp.p)
      city.tgt.getPoint(t, tmp.t)
      director.camZ = tmp.p.z
      // strong on still shots, gentle while flying near the umbrella
      amp = lerp(0.45, 0.08, Math.sin(Math.PI * t)) * (t > 0.95 ? 1.4 : 1)
    } else if (ch.id === 'lighter') {
      director.rain = 0 // indoors
      const [bx, by] = PLATE4.position
      tmp.p.set(bx + lerp(-0.4, 0.9, e), by + lerp(-0.2, 0.6, e), shots.d4 * lerp(1.0, 0.68, e))
      tmp.t.set(lerp(bx, shots.flame.x * 0.55 + bx * 0.45, e), lerp(by, shots.flame.y * 0.6, e), 0)
      amp = 0.3
    } else if (ch.id === 'exhale') {
      director.rain = 0.45
      const [bx, by] = PLATE5.position
      // widescreen shows only a band of the square plate: start on the mouth, rise with the smoke
      tmp.p.set(bx + lerp(0.3, -0.5, e), by + lerp(1.2, 3.0, e), shots.d5 * lerp(1.0, 0.86, e))
      tmp.t.set(bx + lerp(0.1, -0.9, e), by + lerp(1.5, 3.4, e), 0)
      amp = 0.4
    } else if (ch.id === 'desk') {
      director.rain = 0
      const [bx, by] = PLATE6.position
      // monitor sits at the right edge: drift right and in, toward the screen
      tmp.p.set(bx + lerp(1.0, 2.3, e), by + lerp(1.0, 1.7, e), shots.d6 * lerp(1.0, 0.86, e))
      tmp.t.set(bx + lerp(1.2, 2.6, e), by + lerp(1.1, 1.9, e), 0)
      amp = 0.3
    } else {
      director.rain = 0
      const [bx, by] = PLATE8.position
      const s = ease(Math.min(u / ROOM_INTERACTIVE, 1)) // settle, then hold for the AFK space
      tmp.p.set(bx + lerp(0.8, 0.6, s), by + lerp(-0.4, 1.3, s), shots.d8 * lerp(0.82, 1.0, s))
      tmp.t.set(bx + lerp(0.8, 0.6, s), by + lerp(-0.2, 1.4, s), 0)
      amp = lerp(0.3, 0.32, s) // keep low: hotspots must not slide away from the cursor
      if (ui.afk) {
        // idle: slow, breathing drift
        const t = state.clock.elapsedTime
        tmp.p.x += Math.sin(t * 0.13) * 0.5
        tmp.p.y += Math.sin(t * 0.21) * 0.15
        tmp.p.z -= (Math.sin(t * 0.09) * 0.5 + 0.5) * 0.8
      }
    }

    // mouse parallax (in the AFK space the pointer becomes a look-around)
    tmp.m.x = damp(tmp.m.x, ui.afk ? 0 : state.pointer.x, 2.5, dt)
    tmp.m.y = damp(tmp.m.y, ui.afk ? 0 : state.pointer.y, 2.5, dt)
    camera.position.set(tmp.p.x + tmp.m.x * amp, tmp.p.y + tmp.m.y * amp * 0.6, tmp.p.z)
    camera.lookAt(tmp.t.x + tmp.m.x * amp * 0.4, tmp.t.y + tmp.m.y * amp * 0.25, tmp.t.z)
  })

  return null
}
