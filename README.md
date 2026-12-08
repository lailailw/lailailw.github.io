# After the Rain — noir portfolio (prototype)

Scroll-driven short film built with React Three Fiber.

| Chapter | Shot | Scroll | Content |
|---|---|---|---|
| City | 01 ("Rainy Neo-Noir Umbrella Crossing") → Cyber-Noir 02 overhead (live 3D umbrella over the painted one, camera dives through it) → 03 | 0 – 0.25 | Hero, captions, About |
| Lighter | 04 | 0.25 – 0.38 | Flame ignites → Experience 01 |
| Exhale | 05 | 0.38 – 0.62 | Live smoke, camera pulls back to the full frame → Experience 02–04 → résumé download |
| Desk | 06 | 0.62 – 0.76 | Live monitor types each project → Selected work 01–02 |
| Still life | 07 | 0.76 – 0.88 | Slide along the table → Selected work 03–04 |
| Room | 08 | 0.88 – 1.0 | AFK space: hotspots, playlist, lightning, idle drift |
| Contact (outro) | 09 | off the scroll path | Contact (nav or desk hotspot) cuts behind smoke to him looking into the camera; Esc / back returns |

Chapter slices live in `src/scene/timeline.js`; every text window in `src/content.js` is chapter-local (0..1),
so a chapter can be resized without touching copy.

**AFK room hotspots:** monitor → all projects · lamp → on/off · window → lightning · him → subtitle lines ·
bottles → play/pause music · desk → contact. Music fades in when the room becomes interactive (unless the visitor
paused it). After 25 s without input the UI hides and the camera drifts ("afk"); any input wakes it.
Lightning also strikes on its own every 14–30 s.

Chapter cuts are hidden by a full-screen smoke veil (`src/scene/Veil.jsx`); each chapter lives at its own x offset.

```bash
npm install
npm run dev      # http://localhost:5173
```

## Where things live
| What | File |
|---|---|
| All text (name, captions, about) | `src/content.js` |
| World layout (plate sizes and positions, umbrella alignment) | `src/scene/layout.js` |
| Chapter cuts / ignition timing | `src/scene/timeline.js` |
| Camera path per chapter | `src/scene/CameraRig.jsx` |
| 2.5D plate shader | `src/scene/DepthPlate.jsx` |
| Rain / umbrella (impacts, run-off) | `src/scene/Rain.jsx`, `Umbrella.jsx`, `UmbrellaWater.jsx` |
| Lighter flame (cursor air: lean, wake, gutter, embers) / smoke | `src/scene/Flame.jsx`, `Smoke.jsx` |
| Live monitor screens | `src/scene/Monitor.jsx` |
| Cipher-decode text (headings, labels, dates, names) | `src/ui/Decode.jsx` (glyph style: `.dc__c` in `styles.css`) |
| AFK room (hotspots, lightning, auto music) | `src/scene/Room.jsx`, `src/ui/store.js` |
| Playlist / player (compact pill ↔ card with scrubber) | `src/ui/audio.js`, `src/ui/Player.jsx` (songs listed in `content.js`) |
| Scene 1 billboard clock (KL time) | `src/scene/BillboardClock.jsx` (corners: `PLATE1.billboard`) |
| Post FX (bloom, grain, vignette) | `src/scene/Experience.jsx` |

## Swapping in real assets
- **Plates:** shot 01 is the 1672×941 "Rainy Neo-Noir Umbrella Crossing" render; shots 02–03 are crops of the Cyber-Noir
  storyboard (`scripts/crop_storyboard.py`, cells 2 and 3).
  Shots 06 (desk, "Rainy Noir Hacker at Night") and 08 (room) are 1672×941 hi-res renders; shots 04, 05, 07 and 09 are cropped at native size from "Noir Rain and Smoke_ Six Cinematic Moments.png" with
  `python3 scripts/crop_grid.py <grid.png> public/plates shot04 shot05 shot06 shot07 shot08 shot09` (then restore the hi-res 06 and 08) (830×307 each).
  Any aspect works; set `aspect` on the plate in `layout.js` and re-measure its uv points.
  Camera moves frame plates by uv (`frame()` in `CameraRig.jsx`) and never leave the plate at any screen ratio;
  exhale and contact may pull back past the plate height (soft letterbox via the plate's `edge` falloff).
- **Shot 04:** the flame painted into the photo is masked out at `flameUv` (radii `flameMask`) and replaced by the live
  flame at `flameBaseUv`.
- **Shot 01 face:** the umbrella's shadow is cast over his eyes by `scripts/shade_face.py` (applied to the original render).
  Re-run on a new render: `python3 scripts/shade_face.py "<render.png>" public/plates/shot01.jpg [darkness 0..1]`.
- **Shot 05 smoke:** the smoke painted into the panel is faded out by `scripts/clean_smoke.py` so only the live smoke
  moves. Re-run it on a new render: `python3 scripts/clean_smoke.py <shot05_raw.jpg> public/plates/shot05.jpg [strength]`.
- **Depth maps:** `public/plates/shotNN_depth.png` (white = near). The current ones are hand-made blobs from
  `scripts/fake_depth.py`. Replace them with Depth Anything V2 output for real parallax.
- **Wide plate 03:** the square panel is widened with soft bokeh (`shot03_wide.jpg`, `scripts/extend_plate.py`) so the
  camera can pull back and leave dark space for About. A real 16:9 render replaces it; then re-check `P3_FACE` in `layout.js`.
- **Songs:** `public/audio/song1-3.mp3` + `song1-3.jpg` covers (256×256; corners rounded in CSS). Song 1 loops until the visitor presses next/prev, then the playlist runs; credit line is `songCredit`. Edit the list in `content.js`.
- **Projects:** `content.projects` — `url: null` shows "Private · NDA", `'#'` shows "Demo link coming soon".
  `code` lines are what the monitor types.
- **Monitors / hotspots:** screen quads (4 perspective corners, TL TR BR BL) and hotspot anchors are uv points in `layout.js` (`PLATE6`, `PLATE8`, lamp mask `lampMask`);
  the screen's flat depth is stamped into the depth map by `scripts/fake_depth.py`.
- **Room storm:** rain on the glass, the storm's flash and the lightning bolt only draw inside `public/plates/shot08_window.png`
  (white = glass). Rebuild it after swapping the room render: `python3 scripts/window_mask.py public/plates/shot08.jpg public/plates/shot08_window.png [preview.png]`
  and re-check `BOLT_X` in `src/scene/Room.jsx` (open stretches of sky). Full strikes every 9–21 s, distant flicker in between.
- **Plate extras (DepthPlate props):** `ripple` + `floorFrom` (rain rings on a wet floor, shot 01), `swallow` + `swallowUv/R`
  (throat warp, shot 06, `PLATE6.throatUv`), `lightUv2/lightMask2` (a second painted lamp dimmed with the first, room's left lamp).
  Shader edits need a full page reload; Vite's hot update does not recompile the material.
- **Resume:** `public/resume.pdf`. Experience copy in `content.js` is condensed from it.
