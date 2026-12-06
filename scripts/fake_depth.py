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

def save(name, d, blur=12, stamps=()):
    """stamps: (u0, v0, u1, v1, value) flat rects applied after blur (e.g. screens that get a live overlay)."""
    img = Image.fromarray((np.clip(d, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(img).copy()
    for u0, v0, u1, v1, val in stamps:
        a[int(v0 * N):int(v1 * N), int(u0 * N):int(u1 * N)] = int(val * 255)
    Image.fromarray(a).save(out / name)

# shot01 (Cyber-Noir panel 1): wide street. ground rises toward viewer, man mid-depth, crowd at edges near
d = np.where(y > 0.55, 0.15 + (y - 0.55) / 0.45 * 0.6, 0.08)
d[ellipse(0.51, 0.66, 0.07, 0.21)] = 0.5        # man
d[ellipse(0.515, 0.475, 0.1, 0.04)] = 0.5       # umbrella
edge = ((x < 0.24) | (x > 0.82)) & (y > 0.46)
d[edge] = 0.85
save("shot01_depth.png", d)

# shot02 (Cyber-Noir panel 2): overhead. wet ground far, man rising toward camera, canopy nearest
d = 0.05 + y * 0.1
d[ellipse(0.53, 0.55, 0.12, 0.17)] = 0.35       # coat / shoulders
d[ellipse(0.5, 0.3, 0.21, 0.13)] = 0.6          # canopy
d[ellipse(0.06, 0.55, 0.12, 0.3)] = 0.75        # passer-by left (near, blurred)
d[ellipse(0.92, 0.8, 0.16, 0.25)] = 0.75        # passer-by right
save("shot02_depth.png", d, blur=14)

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
# shot06: drinking at the desk. bottles/glasses nearest, man mid, window far
d = np.full((N, N), 0.08)
d[(x > 0.68) & (y > 0.5) & (y < 0.72)] = 0.45   # desk right
d[ellipse(0.45, 0.62, 0.28, 0.36)] = 0.6        # body
d[ellipse(0.37, 0.33, 0.13, 0.13)] = 0.6        # head
d[ellipse(0.5, 0.33, 0.06, 0.06)] = 0.66        # glass at mouth
d[y > 0.82] = 0.9                               # table edge
d[(x < 0.18) & (y > 0.3)] = 0.95                # bottles left
d[(x > 0.18) & (x < 0.47) & (y > 0.6) & (y < 0.88)] = 0.9  # glasses
save("shot06_depth.png", d, blur=14, stamps=[(0.82, 0.23, 1.0, 0.47, 0.3)])

# shot08: slumped in the chair. window far, man mid, legs/floor near
d = np.full((N, N), 0.05)
d[(x < 0.2) & (y > 0.35) & (y < 0.85)] = 0.5    # left desk + bottles
d[(x > 0.5) & (y > 0.4) & (y < 0.5)] = 0.35     # right desk
d[ellipse(0.42, 0.52, 0.2, 0.32)] = 0.55        # man
d[ellipse(0.75, 0.75, 0.25, 0.2)] = 0.75        # legs
d[y > 0.78] = np.maximum(d[y > 0.78], 0.4 + (y[y > 0.78] - 0.78) * 2.0)  # floor toward camera
d[ellipse(0.86, 0.88, 0.1, 0.07)] = 0.85        # shoes
save("shot08_depth.png", d, blur=14, stamps=[(0.86, 0.26, 0.995, 0.4, 0.3)])
# shot09: looking into the camera. face near, bokeh far, blurred bottle in the foreground left
d = np.full((N, N), 0.08)
d[ellipse(0.5, 0.3, 0.38, 0.3)] = 0.7          # hair
d[ellipse(0.53, 0.47, 0.22, 0.27)] = 0.85       # face
d[ellipse(0.62, 1.0, 0.5, 0.3)] = 0.8           # shoulders
d[ellipse(0.18, 0.85, 0.15, 0.3)] = 0.6         # bottle (out of focus)
save("shot09_depth.png", d, blur=16)
print("ok")
