# After the Rain — noir portfolio (prototype)

Scroll-driven short film built with React Three Fiber.

| Chapter | Shots | Scroll | Content |
|---|---|---|---|
| City | 01 → 02 (live 3D umbrella) → 03 | 0 – 0.38 | Hero, captions, About |
| Lighter | 04 | 0.38 – 0.60 | Flame ignites at 0.45 → Experience 01 |
| Exhale | 05 | 0.60 – 1.0 | Live smoke → Experience 02–04 → résumé download |

Chapter cuts are hidden by a full-screen smoke veil (`src/scene/Veil.jsx`); each chapter lives at its own x offset.

```bash
npm install
npm run dev      # http://localhost:5173
```

## Where things live
| What | File |
|---|---|
| All text (name, captions, about) | `src/content.js` |
| World layout (plate sizes and positions, billboard, umbrella) | `src/scene/layout.js` |
| Chapter cuts / ignition timing | `src/scene/timeline.js` |
| Camera path per chapter | `src/scene/CameraRig.jsx` |
| 2.5D plate shader | `src/scene/DepthPlate.jsx` |
| Rain / umbrella / billboard | `src/scene/Rain.jsx`, `Umbrella.jsx`, `Billboard.jsx` |
| Lighter flame + sparks / smoke | `src/scene/Flame.jsx`, `Smoke.jsx` |
| Post FX (bloom, grain, vignette) | `src/scene/Experience.jsx` |

## Swapping in real assets
- **Plates:** replace `public/plates/shotNN.jpg` with hi-res renders. Any aspect works (16:9 recommended); width follows the image.
  Re-measure the billboard and focus coordinates in `layout.js` if the framing changes.
  Regenerate the placeholders with `python3 scripts/crop_storyboard.py <storyboard.png> public/plates [cell] [name]`
  (shot03 comes from cell 3 of the Cyber-Noir storyboard).
- **Shot 04:** the flame painted into the photo is masked out at `flameUv` and replaced by the live flame at `flameBaseUv`.
  Re-measure both in `layout.js` for the new render.
- **Depth maps:** `public/plates/shotNN_depth.png` (white = near). The current ones are hand-made blobs from
  `scripts/fake_depth.py`. Replace them with Depth Anything V2 output for real parallax.
- **Song:** put it at `public/audio/soundtrack.mp3`. The sound toggle appears automatically.
- **Resume:** `public/resume.pdf`. Experience copy in `content.js` is condensed from it.
