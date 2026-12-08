// World layout. A plate is (size * imageAspect) wide and size tall; image coord (u,v) maps to
// x = cx + (u - 0.5) * size * imageAspect, y = cy + (0.5 - v) * size.
// Shot 01: measured on the 1672x941 render. Shots 02-03: measured on the square storyboard crops. Shots 04-09: measured on the
// 830x307 "Noir Rain and Smoke" panels. Re-measure uv points if a plate is re-rendered.
// Each chapter lives at its own x offset so scenes never overlap; the smoke veil hides the cut.

export const uvToWorld = (plate, [u, v], lift = 0) => [
  plate.position[0] + (u - 0.5) * plate.size * (plate.aspect || 1),
  plate.position[1] + (0.5 - v) * plate.size,
  plate.position[2] + lift,
]

// ---------- chapter 1: city → overhead umbrella → under the brim → about ----------
// Cyber-Noir panels 1-3. Plates sit one behind another along -z; the camera flies through them.
export const PLATE1 = {
  src: '/plates/shot01.jpg', // "Rainy Neo-Noir Umbrella Crossing" (1672x941): him walking toward camera, crowd around
  depth: '/plates/shot01_depth.png',
  size: 16,
  aspect: 1672 / 941,
  depthScale: 2,
  position: [0, 0, 0],
  umbrellaUv: [0.485, 0.18], // painted canopy centre (push-in target)
  // billboard on the right (TL TR BR BL uv): live KL clock. The skyline there is flat in the depth map (0.06)
  billboard: { quad: [[0.7030, 0.2310], [0.7565, 0.1850], [0.7597, 0.3140], [0.7050, 0.3398]], depth: 0.06 }, // per the hand draft: steeper top edge than the painted board; opaque, so it also covers the white rim
  floorFrom: 0.66, // wet street starts here (image v): rain ripples below
}

// panel 2: overhead shot. Positioned so its painted umbrella lines up with panel 1's on screen.
const P2_SIZE = 12
const P2_UMBRELLA_UV = [0.5, 0.3]
const P1_UMB = [(PLATE1.umbrellaUv[0] - 0.5) * PLATE1.size * PLATE1.aspect, (0.5 - PLATE1.umbrellaUv[1]) * PLATE1.size]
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
  depthScale: 2.2, // softer relief: less stretching around the umbrella shaft
  // square part starts at the plate's left edge; face sits 0.55 * size into it
  position: [P3_FACE[0] - 0.55 * 22 + (22 * WIDE) / 2, P3_FACE[1], FOCUS[2]],
  focus: FOCUS,
  face: P3_FACE, // world x/y of his face (narrow screens re-centre on it)
}

// ---------- chapters 2-6 + contact: "Noir Rain and Smoke" panels (830x307, ~2.7:1) ----------
// size = plate height; width = size * aspect. Camera framing lives in CameraRig (frame()).
const CINE = 830 / 307

// lighter
export const PLATE4 = {
  src: '/plates/shot04.jpg',
  depth: '/plates/shot04_depth.png',
  size: 16,
  aspect: CINE,
  depthScale: 2,
  position: [100, 0, 0],
  flameUv: [0.6, 0.41], // centre of the painted flame (masked out; live flame replaces it)
  flameMask: [0.04, 0.11], // mask radii (plate-height units)
  flameBaseUv: [0.598, 0.535], // lighter nozzle
}

// exhale
export const PLATE5 = {
  src: '/plates/shot05.jpg',
  depth: '/plates/shot05_depth.png',
  size: 16,
  aspect: CINE,
  depthScale: 2.5,
  edge: 0.12, // soft top/bottom falloff: exhale pulls back past the plate height
  position: [200, 0, 0],
  mouthUv: [0.37, 0.43],
}

// desk / projects 01-02: drinking at the desk, monitor on the right edge
export const PLATE6 = {
  src: '/plates/shot06.jpg', // 1672x941 hi-res render ("Rainy Noir Hacker at Night")
  depth: '/plates/shot06_depth.png',
  size: 16,
  aspect: 1672 / 941,
  depthScale: 2,
  edge: 0.02, // monitor touches the right edge
  position: [300, 0, 0],
  // screen corners TL, TR, BR, BL (uv; the monitor is seen in perspective), flat depth stamped in the depth map
  screen: { quad: [[0.906, 0.278], [0.998, 0.257], [0.998, 0.531], [0.907, 0.534]], depth: 0.3 },
  throatUv: [0.54, 0.4], // Adam's apple, for the swallow
  throatR: [0.022, 0.045],
}

// still life / projects 03-04: ashtray, bottles, monitor out of focus behind
export const PLATE7 = {
  src: '/plates/shot07.jpg',
  depth: '/plates/shot07_depth.png',
  size: 16,
  aspect: CINE,
  depthScale: 2.2,
  position: [350, 0, 0],
}

// AFK room: slumped in the chair
export const PLATE8 = {
  src: '/plates/shot08.jpg', // 1672x941 hi-res room render ("Rainy Neo-Noir Apartment Reverie")
  depth: '/plates/shot08_depth.png',
  size: 16,
  aspect: 1672 / 941,
  depthScale: 2,
  position: [400, 0, 0],
  screen: { quad: [[0.785, 0.266], [0.886, 0.23], [0.883, 0.399], [0.782, 0.414]], depth: 0.3 }, // TL TR BR BL
  lampUv: [0.715, 0.23], // desk lamp shade opening
  lampMask: [0.04, 0.025],
  lamp2Uv: [0.228, 0.332], // left desk lamp: dims with the right one when the lamp is switched off
  lamp2Mask: [0.022, 0.02],
  // hotspot anchors: [u, v, depth 0..1]
  hotspots: {
    monitor: [0.834, 0.32, 0.3],
    lamp: [0.72, 0.215, 0.3],
    window: [0.585, 0.3, 0.05], // city through the glass, between him and the lamp
    man: [0.385, 0.33, 0.5],
    music: [0.17, 0.39, 0.4], // the speaker
    contact: [0.79, 0.47, 0.3], // desk, by the glass bowl
  },
}

// contact outro (opens from Contact; not on the scroll path): looking into the camera
export const PLATE9 = {
  src: '/plates/shot09.jpg',
  depth: '/plates/shot09_depth.png',
  size: 16,
  aspect: 830 / 309,
  depthScale: 2.5,
  edge: 0.1, // soft letterbox: the camera pulls back past the plate height
  position: [500, 0, 0],
}

/** world corners (TL, TR, BR, BL) of a plate's screen quad, plus its mean size (for the canvas aspect) */
export function screenQuad(plate) {
  const lift = plate.screen.depth * plate.depthScale + 0.04
  const corners = plate.screen.quad.map((uv) => uvToWorld(plate, uv, lift))
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
  const [tl, tr, br, bl] = corners
  return { corners, width: (dist(tl, tr) + dist(bl, br)) / 2, height: (dist(tl, bl) + dist(tr, br)) / 2 }
}
