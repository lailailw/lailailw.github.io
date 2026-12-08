import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'

const W = 256
const GROW = 1.3 // mesh size vs the painted board; the margin is the fade
const F = (1 - 1 / GROW) / 2 // fade width per side, as a fraction of the canvas
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kuala_Lumpur', hour: '2-digit', minute: '2-digit', hour12: false })
const day = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kuala_Lumpur', weekday: 'short', day: '2-digit', month: 'short' })

/**
 * The billboard on the right of shot 01 becomes a live LED clock showing Kuala Lumpur time
 * (the city the film is set in). Drawn on a canvas, soft-blurred so it sits in the out-of-focus
 * background, stretched over the painted billboard's four corners like the monitors.
 * A grey panel, small dim type. The mesh is GROW times the board: the board-sized core is opaque
 * (the bright painted board never shows) and the extra margin fades out on all four sides.
 * Every few seconds the signal glitches: rows tear sideways, the channels split, the panel flickers.
 */
export function BillboardClock({ corners, width, height, opacity = () => 1 }) {
  const mat = useRef()
  const state = useRef({ tick: -1, next: 2.5, until: 0, glitching: false })
  const H = Math.round((W * height) / width)
  const { ctx, clean, cctx, texture } = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const clean = document.createElement('canvas') // the undamaged frame; glitches are cut from it
    clean.width = W
    clean.height = H
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    return { ctx: canvas.getContext('2d'), clean, cctx: clean.getContext('2d'), texture }
  }, [H])

  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1, 8, 8)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    const raw = corners.map((c) => new THREE.Vector3(...c))
    const mid = raw.reduce((a, v) => a.add(v), new THREE.Vector3()).multiplyScalar(0.25)
    const [tl, tr, br, bl] = raw.map((v) => v.sub(mid).multiplyScalar(GROW).add(mid))
    const top = new THREE.Vector3()
    const bottom = new THREE.Vector3()
    const p = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      top.lerpVectors(tl, tr, uv.getX(i))
      bottom.lerpVectors(bl, br, uv.getX(i))
      p.lerpVectors(bottom, top, uv.getY(i))
      pos.setXYZ(i, p.x, p.y, p.z)
    }
    g.computeBoundingSphere()
    return g
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [corners.flat().join(',')])

  const drawClean = (tick) => {
    const now = new Date()
    const [hh, mm] = fmt.format(now).split(':')
    const colon = tick % 2 ? ':' : ' '
    const c = cctx
    const g = c.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, '#454a52')
    g.addColorStop(1, '#33373e')
    c.filter = 'none'
    c.shadowBlur = 0
    c.fillStyle = g
    c.globalCompositeOperation = 'source-over'
    c.fillRect(0, 0, W, H)
    c.save()
    c.translate(W * F, H * F) // type is laid out in the board-sized core
    c.scale(1 / GROW, 1 / GROW)
    c.filter = 'blur(1.4px)' // out of focus, like the rest of the skyline
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    // sized from the width: the board is tall and narrow, a height-based size spilled off the sides
    const big = Math.round(Math.min(W * 0.21, H * 0.2))
    const small = Math.round(big * 0.24)
    c.fillStyle = 'rgba(228, 232, 240, 0.8)'
    c.shadowColor = 'rgba(120, 160, 230, 0.6)'
    c.shadowBlur = 10
    c.font = `600 ${big}px ui-monospace, Menlo, monospace`
    c.fillText(`${hh}${colon}${mm}`, W / 2, H * 0.44)
    c.shadowBlur = 4
    c.fillStyle = 'rgba(190, 196, 206, 0.65)'
    c.font = `500 ${small}px ui-monospace, Menlo, monospace`
    c.fillText(day.format(now).toUpperCase(), W / 2, H * 0.44 + big * 0.85)
    c.fillText('KUALA LUMPUR', W / 2, H * 0.44 + big * 1.2)
    c.restore()
    // faint LED scanlines
    c.filter = 'none'
    c.shadowBlur = 0
    c.fillStyle = 'rgba(0, 0, 0, 0.22)'
    for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1.5)
    // feather all four sides: opaque inside the core, fading to nothing at the mesh edge
    c.globalCompositeOperation = 'destination-in'
    const fx = c.createLinearGradient(0, 0, W, 0)
    fx.addColorStop(0, 'rgba(0,0,0,0)')
    fx.addColorStop(F, 'rgba(0,0,0,1)')
    fx.addColorStop(1 - F, 'rgba(0,0,0,1)')
    fx.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = fx
    c.fillRect(0, 0, W, H)
    const fy = c.createLinearGradient(0, 0, 0, H)
    fy.addColorStop(0, 'rgba(0,0,0,0)')
    fy.addColorStop(F, 'rgba(0,0,0,1)')
    fy.addColorStop(1 - F, 'rgba(0,0,0,1)')
    fy.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = fy
    c.fillRect(0, 0, W, H)
    c.globalCompositeOperation = 'source-over'
  }

  const drawGlitch = (t) => {
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
    ctx.clearRect(0, 0, W, H)
    ctx.drawImage(clean, 0, 0)
    // torn rows
    const bands = 3 + Math.floor(Math.random() * 4)
    for (let i = 0; i < bands; i++) {
      const y = Math.random() * H
      const h = 3 + Math.random() * H * 0.08
      const dx = (Math.random() - 0.5) * W * 0.18
      ctx.drawImage(clean, 0, y, W, h, dx, y, W, h)
    }
    // channel split: a red and a cyan ghost
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.18
    ctx.filter = 'sepia(1) saturate(6) hue-rotate(-50deg)'
    ctx.drawImage(clean, 3, 0)
    ctx.filter = 'sepia(1) saturate(6) hue-rotate(150deg)'
    ctx.drawImage(clean, -3, 0)
    ctx.filter = 'none'
    // flicker (source-atop: only darkens what is drawn, the faded edges stay faded)
    ctx.globalCompositeOperation = 'source-atop'
    ctx.globalAlpha = Math.random() * 0.45
    ctx.fillStyle = '#05080d'
    ctx.fillRect(0, 0, W, H)
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }

  useFrame((s) => {
    const o = opacity()
    mat.current.opacity = o // core is opaque: the bright painted board must not show through
    mat.current.visible = o > 0.001
    if (o <= 0.001) return
    const t = s.clock.elapsedTime
    const st = state.current
    let dirty = false
    const tick = Math.floor(t * 2) // the colon blinks twice a second
    if (tick !== st.tick) {
      st.tick = tick
      drawClean(tick)
      dirty = true
    }
    if (t > st.next) {
      st.until = t + 0.12 + Math.random() * 0.3
      st.next = t + 3 + Math.random() * 5
    }
    if (t < st.until) {
      drawGlitch(t)
      st.glitching = true
      texture.needsUpdate = true
      return
    }
    if (dirty || st.glitching) {
      st.glitching = false
      ctx.clearRect(0, 0, W, H)
      ctx.drawImage(clean, 0, 0)
      texture.needsUpdate = true
    }
  })

  return (
    <mesh geometry={geometry} renderOrder={1}>
      <meshBasicMaterial ref={mat} map={texture} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  )
}
