// World layout. A plate is (size * imageAspect) wide and size tall; image coord (u,v) maps to
// x = cx + (u - 0.5) * size * imageAspect, y = cy + (0.5 - v) * size.
// Coordinates below were measured on the square placeholder crops: re-measure
// uv points when hi-res plates with a different framing arrive.
// Each chapter lives at its own x offset so scenes never overlap; the smoke veil hides the cut.

export const uvToWorld = (plate, [u, v], lift = 0) => [
  plate.position[0] + (u - 0.5) * plate.size,
  plate.position[1] + (0.5 - v) * plate.size,
  plate.position[2] + lift,
]

// ---------- chapter 1: city → overhead umbrella → under the brim → about ----------
// Cyber-Noir panels 1-3. Plates sit one behind another along -z; the camera flies through them.
export const PLATE1 = {
  src: '/plates/shot01.jpg', // panel 1: wide street, him centre under the umbrella
  depth: '/plates/shot01_depth.png',
  size: 16,
  depthScale: 2,
  position: [0, 0, 0],
  umbrellaUv: [0.515, 0.475], // painted canopy centre (push-in target)
}

// panel 2: overhead shot. Positioned so its painted umbrella lines up with panel 1's on screen.
const P2_SIZE = 12
const P2_UMBRELLA_UV = [0.5, 0.3]
const P1_UMB = [(PLATE1.umbrellaUv[0] - 0.5) * PLATE1.size, (0.5 - PLATE1.umbrellaUv[1]) * PLATE1.size]
export const PLATE2 = {
  src: '/plates/shot02.jpg',
  depth: '/plates/shot02_depth.png',
  size: P2_SIZE,
  depthScale: 1.5,
  position: [P1_UMB[0] - (P2_UMBRELLA_UV[0] - 0.5) * P2_SIZE, P1_UMB[1] - (0.5 - P2_UMBRELLA_UV[1]) * P2_SIZE, -10],
  umbrellaUv: P2_UMBRELLA_UV,
}

// live 3D umbrella laid over panel 2's painted one, seen from above (apex toward the camera,
// tilted so the shaft drops down-screen toward his hand like in the painting)
export const UMBRELLA = {
  position: [P1_UMB[0], P1_UMB[1], PLATE2.position[2] + 0.6 * PLATE2.depthScale], // rim centre
  rotation: [1.2, 0, 0],
  radius: 2.4, // painted canopy is ~0.41 of the plate wide -> 0.41 * 12 / 2
  height: 0.9,
}

// where the camera ends after diving through the canopy; panel 3 is framed from here
export const CITY_END = [P1_UMB[0] + 0.7, P1_UMB[1] - 0.3, -10.6]
const WIDE = 1820 / 1024 // *_wide.jpg plates: square panel + soft bokeh grown off one side (scripts/extend_plate.py)
const P3_DIST = 22.5 // camera → plate; pulled back so the About text gets the dark right half
const FOCUS = [CITY_END[0], CITY_END[1] + 0.3, CITY_END[2] - P3_DIST]
const P3_FACE = [FOCUS[0] - 7.4, FOCUS[1] + 0.8] // face left of frame
export const PLATE3 = {
  src: '/plates/shot03_wide.jpg', // panel 3 widened to the right (face at u 0.55 of the square part)
  depth: '/plates/shot03_wide_depth.png',
  size: 22,
  depthScale: 3,
  // square part starts at the plate's left edge; face sits 0.55 * size into it
  position: [P3_FACE[0] - 0.55 * 22 + (22 * WIDE) / 2, P3_FACE[1], FOCUS[2]],
  focus: FOCUS,
}

// ---------- contact outro (opens from Contact; not on the scroll path) ----------
const C_FOCUS = [500, 0, 0]
const C_FACE = [C_FOCUS[0] + 7.0, C_FOCUS[1] + 0.9] // face right, contact details on the left
const P9_W = 2140 / 1024 // panel 9 grown 796 px to the left and 320 px to the right
export const PLATE9 = {
  src: '/plates/shot09_wide2.jpg',
  depth: '/plates/shot09_wide2_depth.png',
  size: 22,
  depthScale: 2.5,
  // the square part ends 320 px (of 1024) before the plate's right edge; face at u 0.52, v 0.45 of it
  position: [C_FACE[0] + (0.48 + 320 / 1024) * 22 - (22 * P9_W) / 2, C_FACE[1] - 0.05 * 22, 0],
  focus: C_FOCUS,
  dist: [23, 20.5], // slow push-in after the cut
}

// ---------- chapter 2: lighter ----------
export const PLATE4 = {
  src: '/plates/shot04.jpg',
  depth: '/plates/shot04_depth.png',
  size: 16,
  depthScale: 2,
  position: [100, 0, 0],
  flameUv: [0.68, 0.415], // centre of the painted flame (masked out; live flame replaces it)
  flameBaseUv: [0.677, 0.5], // lighter nozzle
}

// ---------- chapter 3: exhale ----------
export const PLATE5 = {
  src: '/plates/shot05.jpg',
  depth: '/plates/shot05_depth.png',
  size: 16,
  depthScale: 2.5,
  position: [200, 0, 0],
  mouthUv: [0.4, 0.36],
}

// ---------- chapter 4: desk / projects ----------
export const PLATE6 = {
  src: '/plates/shot06.jpg',
  depth: '/plates/shot06_depth.png',
  size: 16,
  depthScale: 2,
  edge: 0.02, // monitor touches the right edge of the placeholder crop
  position: [300, 0, 0],
  screen: { uv: [0.826, 0.247, 0.995, 0.458], depth: 0.3 }, // u0 v0 u1 v1, flat depth stamped in the depth map
  lampUv: [0.635, 0.31],
}

// ---------- chapter 5: AFK room ----------
export const PLATE8 = {
  src: '/plates/shot08.jpg',
  depth: '/plates/shot08_depth.png',
  size: 16,
  depthScale: 2,
  position: [400, 0, 0],
  screen: { uv: [0.874, 0.274, 0.984, 0.386], depth: 0.3 },
  lampUv: [0.79, 0.235],
  // hotspot anchors: [u, v, depth 0..1]
  hotspots: {
    monitor: [0.93, 0.33, 0.3],
    lamp: [0.8, 0.27, 0.35],
    window: [0.56, 0.3, 0.05],
    man: [0.33, 0.31, 0.55],
    music: [0.17, 0.36, 0.5],
    contact: [0.72, 0.42, 0.35],
  },
}

/** world rect for a uv box on a plate (lift = depth * depthScale + 0.04) */
export function screenRect(plate) {
  const [u0, v0, u1, v1] = plate.screen.uv
  const c = uvToWorld(plate, [(u0 + u1) / 2, (v0 + v1) / 2], plate.screen.depth * plate.depthScale + 0.04)
  return { position: c, width: (u1 - u0) * plate.size, height: (v1 - v0) * plate.size }
}
