import * as THREE from 'three'
import { useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { scroll, director } from '../scroll'
import { ui } from '../ui/store'
import { PLATE1, UMBRELLA, CITY_END, PLATE3, PLATE4, PLATE5, PLATE6, PLATE7, PLATE8, PLATE9 } from './layout'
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
 * still:   slide along the table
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
    // Face shot: on wide screens the face sits left and About takes the dark right half. A narrow
    // (phone) frame is too thin for that, so slide the final shot until the face is in view:
    // horizontally at most half-way to the frame edge, and on portrait screens up into the top part
    // (About is a bottom sheet there), never past the plate's edge.
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)
    const dist = ez - fz
    const hw = dist * tan * aspect
    const hh = dist * tan
    const [faceX, faceY] = PLATE3.face
    const faceDx = faceX - fx // < 0: left of the aim
    const sx = faceDx + Math.min(-faceDx, hw * 0.5)
    const portrait = 1 - smoothstep(aspect, 0.7, 1.0) // 0 on landscape, 1 on phones held upright
    const plateBottom = PLATE3.position[1] - PLATE3.size / 2
    const sy = portrait * Math.max(faceY - fy - hh * 0.3, plateBottom + hh - fy)
    const pos = new THREE.CatmullRomCurve3(
      [
        V(0, 1.0, cover), // panel 1 wide
        V(ux * 0.7, lerp(1.0, uy, 0.6), cover * 0.45), // push toward him (umbrella sits high in the frame)
        V(ux, uy + 0.3, 1.0), // dissolve into the overhead shot
        V(ux + 0.5, uy + 0.5, uz + 3.9), // hover over the wet canopy
        V(ex, uy + 0.2, uz + 0.2), // dive through the fabric, beside the shaft
        V(ex + sx, ey + sy, ez), // under the brim
      ],
      false,
      'centripetal',
    )
    const tgt = new THREE.CatmullRomCurve3(
      [V(0, 1.0, 0), V(ux, uy, 0), V(ux, uy, uz), V(ux, uy + 0.3, uz + 0.8), V(fx + sx, fy + sy, fz), V(fx + sx, fy + sy, fz)],
      false,
      'centripetal',
    )
    return { pos, tgt }
  }, [aspect, plateAspect, camera.fov])

  /**
   * Frame a plate: look at uv (cu, cv) from a distance where k = fraction of the plate height in view.
   * k and the centre are clamped so the frame never leaves the plate, whatever the screen ratio.
   */
  const frame = useMemo(() => {
    const tan = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)
    // over: allow pulling back past the plate height (up to the full width) — top/bottom then
    // fade into black through the plate's edge falloff, like a soft letterbox
    return (plate, cu, cv, k, p, t, over = false) => {
      const pa = plate.aspect || 1
      const kMax = over ? 0.98 * (pa / aspect) : 0.96 * Math.min(1, pa / aspect)
      k = Math.min(k, kMax)
      const visU = (k * aspect) / pa
      cu = visU >= 1 ? 0.5 : THREE.MathUtils.clamp(cu, visU / 2, 1 - visU / 2)
      cv = k >= 1 ? 0.5 : THREE.MathUtils.clamp(cv, k / 2, 1 - k / 2)
      const [px, py, pz] = plate.position
      const x = px + (cu - 0.5) * plate.size * pa
      const y = py + (0.5 - cv) * plate.size
      p.set(x, y, pz + (k * plate.size) / (2 * tan))
      t.set(x, y, pz)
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
    const cap = 0.004 * Math.min(3, dt * 60) // per-frame at 60fps; scaled so 30fps phones cross cuts at the same speed
    if (nearCut && Math.abs(step) > cap) next = scroll.current + Math.sign(step) * cap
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
      const k = ease(Math.min((state.clock.elapsedTime - cut.since) / 14, 1)) // slow push-in
      // face sits right of frame, contact details on the bokeh to the left
      frame(PLATE9, 0.45, 0.5, lerp(1.4, 1.2, k), tmp.p, tmp.t, true) // whole frame, then ease in
      amp = 0.3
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
      // slow dolly toward the flame (right of centre; experience card on the left)
      frame(PLATE4, lerp(0.47, 0.55, e), lerp(0.5, 0.45, e), lerp(0.96, 0.64, e), tmp.p, tmp.t)
      amp = 0.3
    } else if (ch.id === 'exhale') {
      director.rain = 0.45
      // pull back as he exhales: face + the whole smoke trail in frame
      frame(PLATE5, lerp(0.5, 0.46, e), lerp(0.45, 0.5, e), lerp(0.9, 1.4, e), tmp.p, tmp.t, true)
      amp = 0.4
    } else if (ch.id === 'desk') {
      director.rain = 0
      // drift right and in, toward the monitor at the right edge
      // 16:9 plate: end tight enough (0.64 of its height) that wide screens still travel right
      frame(PLATE6, lerp(0.5, 0.75, e), lerp(0.5, 0.4, e), lerp(0.96, 0.64, e), tmp.p, tmp.t)
      amp = 0.3
    } else if (ch.id === 'still') {
      director.rain = 0
      // slide along the table, ashtray → phone, monitor glowing out of focus
      frame(PLATE7, lerp(0.4, 0.6, e), lerp(0.56, 0.5, e), lerp(0.92, 0.82, e), tmp.p, tmp.t)
      amp = 0.35
    } else {
      director.rain = 0
      const s = ease(Math.min(u / ROOM_INTERACTIVE, 1)) // settle, then hold for the AFK space
      frame(PLATE8, 0.52, lerp(0.42, 0.5, s), lerp(0.8, 0.94, s), tmp.p, tmp.t)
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
