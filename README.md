# After the Rain — noir portfolio (prototype)

Scroll-driven short film built with React Three Fiber.

| Chapter | Shot | Scroll | Content |
|---|---|---|---|
| City | Cyber-Noir 01 → 02 overhead (live 3D umbrella over the painted one, camera dives through it) → 03 | 0 – 0.27 | Hero, captions, About |
| Lighter | 04 | 0.27 – 0.42 | Flame ignites → Experience 01 |
| Exhale | 05 | 0.42 – 0.64 | Live smoke → Experience 02–04 → résumé download |
| Desk | 06 | 0.64 – 0.85 | Live monitor types each project → Selected work |
| Room | 08 | 0.85 – 1.0 | AFK space: hotspots, playlist, lightning, idle drift |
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
| Rain / umbrella | `src/scene/Rain.jsx`, `Umbrella.jsx` |
| Lighter flame + sparks / smoke | `src/scene/Flame.jsx`, `Smoke.jsx` |
| Live monitor screens | `src/scene/Monitor.jsx` |
| AFK room (hotspots, lightning, auto music) | `src/scene/Room.jsx`, `src/ui/store.js` |
| Playlist | `src/ui/audio.js` (songs listed in `content.js`) |
| Post FX (bloom, grain, vignette) | `src/scene/Experience.jsx` |

## Swapping in real assets
- **Plates:** replace `public/plates/shotNN.jpg` with hi-res renders. Any aspect works (16:9 recommended); width follows the image.
  Re-measure `umbrellaUv` (panels 1 and 2) and focus coordinates in `layout.js` if the framing changes.
  Regenerate the placeholders with `python3 scripts/crop_storyboard.py <storyboard.png> public/plates [cell] [name]`
  (shot03 comes from cell 3 of the Cyber-Noir storyboard).
- **Shot 04:** the flame painted into the photo is masked out at `flameUv` and replaced by the live flame at `flameBaseUv`.
  Re-measure both in `layout.js` for the new render.
- **Depth maps:** `public/plates/shotNN_depth.png` (white = near). The current ones are hand-made blobs from
  `scripts/fake_depth.py`. Replace them with Depth Anything V2 output for real parallax.
- **Wide plates:** shots 03 and 09 are square panels widened with soft bokeh (`*_wide.jpg`, `shot09_wide2.jpg`) by
  `scripts/extend_plate.py`, so the camera can pull back and leave dark space for text. A real 16:9 render replaces them;
  then re-check the face positions (`P3_FACE`, `C_FACE`) in `layout.js`.
- **Songs:** `public/audio/song1-3.mp3` + `song1-3.jpg` covers (extracted from the MP3s' embedded artwork). Edit the list in `content.js`.
- **Projects:** `content.projects` — `url: null` shows "Private · NDA", `'#'` shows "Demo link coming soon".
  `code` lines are what the monitor types.
- **Monitors / hotspots:** screen rects and hotspot anchors are uv points in `layout.js` (`PLATE6`, `PLATE8`);
  the screen's flat depth is stamped into the depth map by `scripts/fake_depth.py`.
- **Resume:** `public/resume.pdf`. Experience copy in `content.js` is condensed from it.
