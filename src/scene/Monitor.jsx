import * as THREE from 'three'
import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'

const W = 512
const KEYWORDS = /\b(?:const|let|await|class|private|val|fun|return|SELECT|FROM|GROUP|BY|COUNT|void|self|new|true|false)\b/g

/**
 * Live monitor screen drawn on a canvas. getScreen() returns { title, lines, key }.
 * When key changes, typing restarts. Drawn ~20 fps.
 * corners: world-space TL, TR, BR, BL of the screen as painted (perspective quad); the canvas is
 * stretched over it bilinearly so it sits exactly on the monitor in the photo.
 */
export function Monitor({ getScreen, opacity = () => 1, corners, width, height }) {
  const mat = useRef()
  const state = useRef({ key: null, start: 0, lastDraw: 0 })
  // canvas matches the screen's aspect so text isn't stretched
  const H = Math.round((W * height) / width)
  const { ctx, texture } = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = W
    canvas.height = H
    const ctx = canvas.getContext('2d')
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    return { canvas, ctx, texture }
  }, [])

  const geometry = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1, 12, 12)
    const pos = g.attributes.position
    const uv = g.attributes.uv
    const [tl, tr, br, bl] = corners.map((c) => new THREE.Vector3(...c))
    const top = new THREE.Vector3()
    const bottom = new THREE.Vector3()
    const p = new THREE.Vector3()
    for (let i = 0; i < pos.count; i++) {
      const s = uv.getX(i)
      const t = uv.getY(i) // 1 = top
      top.lerpVectors(tl, tr, s)
      bottom.lerpVectors(bl, br, s)
      p.lerpVectors(bottom, top, t)
      pos.setXYZ(i, p.x, p.y, p.z)
    }
    g.computeBoundingSphere()
    return g
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [corners.flat().join(',')])

  useFrame((s) => {
    const o = opacity()
    mat.current.opacity = o * 0.95
    mat.current.visible = o > 0.001
    if (o <= 0.001) return
    const t = s.clock.elapsedTime
    if (t - state.current.lastDraw < 0.05) return
    state.current.lastDraw = t
    const scr = getScreen()
    if (scr.key !== state.current.key) {
      state.current.key = scr.key
      state.current.start = t
    }
    const typed = Math.floor((t - state.current.start) * 38) // chars per second

    ctx.fillStyle = '#070b14'
    ctx.fillRect(0, 0, W, H)
    // title bar
    ctx.fillStyle = '#111a2c'
    ctx.fillRect(0, 0, W, 34)
    ;['#e5534b', '#d9a441', '#57ab5a'].forEach((c, i) => {
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.arc(18 + i * 18, 17, 5, 0, Math.PI * 2)
      ctx.fill()
    })
    ctx.font = '500 15px ui-monospace, Menlo, monospace'
    ctx.fillStyle = '#8fa3c7'
    ctx.fillText(scr.title, 80, 22)

    // code, typed out
    ctx.font = '17px ui-monospace, Menlo, monospace'
    let budget = typed
    let y = 70
    let cursorX = 50
    let cursorY = 70
    for (let i = 0; i < scr.lines.length && budget > 0; i++) {
      const line = scr.lines[i]
      const shown = line.slice(0, budget)
      budget -= line.length + 6 // short pause between lines
      ctx.fillStyle = '#3d4b66'
      ctx.fillText(String(i + 1).padStart(2, ' '), 14, y)
      cursorX = drawCode(ctx, shown, 50, y) + 3
      cursorY = y
      y += 27
    }
    // cursor
    if (Math.floor(t * 2) % 2 === 0) {
      ctx.fillStyle = '#9fc2ff'
      ctx.fillRect(cursorX, cursorY - 16, 9, 20)
    }
    // scanlines + vignette
    ctx.fillStyle = 'rgba(0,0,0,0.18)'
    for (let sy = 0; sy < H; sy += 3) ctx.fillRect(0, sy, W, 1)
    texture.needsUpdate = true
  })

  return (
    <mesh geometry={geometry} renderOrder={1}>
      <meshBasicMaterial ref={mat} map={texture} transparent toneMapped={false} depthWrite={false} />
    </mesh>
  )
}

function drawCode(ctx, text, x, y) {
  // minimal highlighter: keywords blue, strings amber, rest pale
  let last = 0
  let cx = x
  const parts = []
  text.replace(/"[^"]*"?|'[^']*'?/g, (m, i) => {
    parts.push([text.slice(last, i), false])
    parts.push([m, 'str'])
    last = i + m.length
  })
  parts.push([text.slice(last), false])
  for (const [chunk, kind] of parts) {
    if (kind === 'str') {
      ctx.fillStyle = '#e0b27a'
      ctx.fillText(chunk, cx, y)
      cx += ctx.measureText(chunk).width
      continue
    }
    let l = 0
    chunk.replace(KEYWORDS, (m, i) => {
      const before = chunk.slice(l, i)
      ctx.fillStyle = '#c9d4e8'
      ctx.fillText(before, cx, y)
      cx += ctx.measureText(before).width
      ctx.fillStyle = '#7aa2f7'
      ctx.fillText(m, cx, y)
      cx += ctx.measureText(m).width
      l = i + m.length
    })
    const rest = chunk.slice(l)
    ctx.fillStyle = '#c9d4e8'
    ctx.fillText(rest, cx, y)
    cx += ctx.measureText(rest).width
  }
  return cx
}
