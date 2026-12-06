"""Placeholder depth maps (white = near) until real ones come from Depth Anything V2.

Usage: python3 scripts/fake_depth.py public/plates
Real pipeline later: run Depth Anything V2 on each hi-res plate, save as shotNN_depth.png.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

out = Path(sys.argv[1])
N = 512
y, x = np.mgrid[0:N, 0:N] / N

def ellipse(cx, cy, rx, ry):
    return (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2) <= 1

def save(name, d, blur=12):
    img = Image.fromarray((np.clip(d, 0, 1) * 255).astype(np.uint8))
    img.filter(ImageFilter.GaussianBlur(blur)).save(out / name)

# shot01: wide street. ground rises toward viewer, man mid-depth, crowd at edges near
d = np.where(y > 0.55, 0.15 + (y - 0.55) / 0.45 * 0.6, 0.08)
d[ellipse(0.52, 0.66, 0.07, 0.22)] = 0.5
d[ellipse(0.52, 0.49, 0.10, 0.03)] = 0.5
edge = ((x < 0.2) | (x > 0.82)) & (y > 0.52)
d[edge] = 0.85
save("shot01_depth.png", d)

# shot03 (Cyber-Noir panel 3): face-on under umbrella
d = np.full((N, N), 0.08)
d[y < 0.32] = 0.55                           # canopy overhead
d[ellipse(0.54, 0.45, 0.22, 0.27)] = 0.82   # head + hair
d[ellipse(0.52, 1.02, 0.55, 0.36)] = 0.9    # shoulders / coat
d[ellipse(0.27, 0.75, 0.035, 0.45)] = 0.85  # shaft + hand
save("shot03_depth.png", d, blur=16)

# shot04: lighter close-up. hand + lighter nearest, face mid, room far
d = np.full((N, N), 0.1)
d[ellipse(0.5, 0.3, 0.22, 0.28)] = 0.45     # face (soft focus)
d[ellipse(0.2, 0.75, 0.3, 0.35)] = 0.55     # arm / coat
d[ellipse(0.52, 0.72, 0.26, 0.3)] = 0.9     # hand
d[ellipse(0.66, 0.5, 0.07, 0.08)] = 0.95    # lighter
save("shot04_depth.png", d, blur=14)

# shot05: head tilted back exhaling. face/neck near, smoke mid, background far
d = np.full((N, N), 0.08)
d[ellipse(0.3, 0.2, 0.3, 0.22)] = 0.35      # smoke
d[ellipse(0.62, 0.45, 0.32, 0.38)] = 0.8    # head
d[ellipse(0.5, 0.8, 0.22, 0.3)] = 0.75      # neck
d[ellipse(0.6, 1.05, 0.6, 0.25)] = 0.9      # shoulders
save("shot05_depth.png", d, blur=16)
print("ok")
