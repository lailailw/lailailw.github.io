"""Cast the umbrella's shadow over his face in shot01: eyes hidden, mouth and chin just readable.

Usage: python3 scripts/shade_face.py "<Rainy Neo-Noir Umbrella Crossing.png>" public/plates/shot01.jpg [depth]
Coordinates are pixels on the 1672x941 render (face centre ~ (840, 232), eyes at y ~ 217).
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
depth = float(sys.argv[3]) if len(sys.argv) > 3 else 0.93  # how dark the shadow gets (0..1)

im = Image.open(src).convert("RGB")
a = np.asarray(im).astype(float)
h, w = a.shape[:2]
y, x = np.mgrid[0:h, 0:w].astype(float)

cx, cy = 840, 232
# brim shadow: full strength down to just below the eyes, easing off over nose and mouth, gone by the chin
vert = 1 - np.clip((y - 234) / (266 - 234), 0, 1) ** 1.2
vert *= np.clip((y - 150) / 20, 0, 1)                      # only under the canopy
horiz = np.exp(-(((x - cx) / 52) ** 2) ** 1.5)             # face + hair width, soft sides
m = np.clip(vert * horiz, 0, 1)
m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(4))).astype(float) / 255
m = (m * depth)[..., None]

shade = np.array([0.55, 0.6, 0.75])  # shadow keeps a little cool night tint
out = a * (1 - m) + a * m * shade * 0.25
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(dst, quality=92)
print("ok", dst)
