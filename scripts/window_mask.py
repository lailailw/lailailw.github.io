"""Window mask for the room plate (shot 08): white = glass / storm outside, black = room.

The rain-on-glass and lightning in DepthPlate only draw where this is white.
Hand-placed shapes (uv, v down) cut out the room in front of the glass; the dark window frames
(mullions) are found from the image's column brightness so rain does not run over them.

Usage: python3 scripts/window_mask.py public/plates/shot08.jpg public/plates/shot08_window.png [preview.png]
Re-check the shapes after swapping in a new room render.
"""
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
preview = sys.argv[3] if len(sys.argv) > 3 else None
img = Image.open(src).convert("RGB")
W, H = 1024, 576
m = Image.new("L", (W, H), 0)
d = ImageDraw.Draw(m)
P = lambda u, v: (u * W, v * H)

def rect(u0, v0, u1, v1, val):
    d.rectangle([P(u0, v0), P(u1, v1)], fill=val)

def ell(cu, cv, ru, rv, val):
    d.ellipse([P(cu - ru, cv - rv), P(cu + ru, cv + rv)], fill=val)

def poly(pts, val):
    d.polygon([P(u, v) for u, v in pts], fill=val)

# glass: the window wall behind the desks, floor line ~0.78
rect(0.205, 0.0, 1.0, 0.78, 255)

# room in front of it
rect(0.0, 0.0, 0.235, 1.0, 0)                       # shelves, cabinet, speaker
rect(0.20, 0.27, 0.26, 0.37, 0)                     # left desk lamp
rect(0.225, 0.35, 0.36, 1.0, 0)                     # left desk + bottles + tower
ell(0.415, 0.22, 0.04, 0.062, 0)                   # head + hair
rect(0.37, 0.27, 0.45, 0.40, 0)                     # neck / collar
poly([(0.35, 0.33), (0.47, 0.28), (0.6, 0.36), (0.63, 0.92), (0.36, 0.94), (0.34, 0.5)], 0)  # torso + chair
poly([(0.58, 0.40), (0.72, 0.40), (0.86, 0.43), (0.86, 0.6), (0.74, 0.53), (0.62, 0.57)], 0)  # thighs
poly([(0.6, 0.5), (0.76, 0.45), (0.92, 0.92), (0.62, 0.97)], 0)  # shins + shoes
ell(0.715, 0.205, 0.04, 0.045, 0)                   # desk lamp shade
poly([(0.735, 0.2), (0.765, 0.27), (0.75, 0.45), (0.735, 0.45), (0.75, 0.28), (0.725, 0.21)], 0)  # lamp arm
rect(0.655, 0.36, 0.78, 0.5, 0)                     # desk clutter
poly([(0.775, 0.215), (0.895, 0.18), (0.895, 0.47), (0.77, 0.47)], 0)  # monitor
rect(0.74, 0.43, 1.0, 1.0, 0)                       # right desk
rect(0.875, 0.2, 1.0, 0.5, 0)                       # bottles on the right
rect(0.68, 0.36, 0.72, 0.47, 0)                     # bottle by the lamp

mask = np.asarray(m).astype(float) / 255

# mullions: columns much darker than their neighbourhood in the upper glass band
a = np.asarray(img.resize((W, H))).astype(float).mean(axis=2) / 255
band = a[int(0.03 * H):int(0.3 * H)].mean(axis=0)
local = np.convolve(band, np.ones(61) / 61, mode="same")
frame = band < local * 0.55
frame = np.convolve(frame.astype(float), np.ones(5), mode="same") > 0
mask[:, frame] *= 0.0

out = Image.fromarray((mask * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(3))
out.save(dst)

if preview:
    base = np.asarray(img.resize((W, H))).astype(float)
    tint = base * 0.5
    tint[..., 2] += np.asarray(out).astype(float) * 0.6
    Image.fromarray(np.clip(tint, 0, 255).astype(np.uint8)).save(preview)
print("ok", int(frame.sum()), "frame columns")
