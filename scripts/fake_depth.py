"""Placeholder depth maps (white = near) until real ones come from Depth Anything V2.

Usage: python3 scripts/fake_depth.py public/plates
Real pipeline later: run Depth Anything V2 on each hi-res plate, save as shotNN_depth.png.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

out = Path(sys.argv[1])
N = 512
y, x = np.mgrid[0:N, 0:N] / N

def ellipse(cx, cy, rx, ry):
    return (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2) <= 1

def poly(pts):
    """mask of a polygon given in uv (v down)"""
    m = Image.new("L", (N, N), 0)
    ImageDraw.Draw(m).polygon([(u * N, v * N) for u, v in pts], fill=1)
    return np.asarray(m).astype(bool)

def save(name, d, blur=12, stamps=(), lines=()):
    """stamps: (u0, v0, u1, v1, value) flat rects applied after blur (e.g. screens that get a live overlay).
    lines: (u0, v0, u1, v1, half_width, value) straight objects (poles) pinned to one depth after the blur:
    constant along the line, feathered only across it, so the displacement can't bend them."""
    img = Image.fromarray((np.clip(d, 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur))
    a = np.asarray(img).astype(float)
    for u0, v0, u1, v1, hw, val in lines:
        du, dv = u1 - u0, v1 - v0
        L = np.hypot(du, dv)
        dist = np.abs((x - u0) * dv - (y - v0) * du) / L                 # perpendicular distance (uv)
        t = np.clip(((x - u0) * du + (y - v0) * dv) / L ** 2, 0, 1)      # position along the line
        v_a, v_b = val if isinstance(val, tuple) else (val, val)
        target = v_a + (v_b - v_a) * t                                    # linear along it: stays straight
        w = np.clip((hw * 3 - dist) / (hw * 2), 0, 1)                     # 1 within hw, fades out by 3*hw
        w = w * w * (3 - 2 * w)
        a = a * (1 - w) + target * 255 * w
    a = a.astype(np.uint8)
    for u0, v0, u1, v1, val in stamps:
        a[int(v0 * N):int(v1 * N), int(u0 * N):int(u1 * N)] = int(val * 255)
    Image.fromarray(a).save(out / name)

# shot01 ("Rainy Neo-Noir Umbrella Crossing", 16:9 — coordinates are uv): him mid-depth walking toward
# camera, crowd behind, blurred passers-by at both edges nearest, wet ground rising toward the viewer
d = np.where(y > 0.62, 0.15 + (y - 0.62) / 0.38 * 0.55, 0.06)
d[(y > 0.45) & (y < 0.75)] = np.maximum(d[(y > 0.45) & (y < 0.75)], 0.25)   # crowd behind him
d[ellipse(0.5, 0.55, 0.075, 0.34)] = 0.5        # man
d[ellipse(0.485, 0.18, 0.11, 0.07)] = 0.5       # umbrella
d[ellipse(0.33, 0.45, 0.06, 0.08)] = 0.4        # umbrella left
d[ellipse(0.82, 0.42, 0.08, 0.06)] = 0.42       # umbrella right
d[ellipse(0.81, 0.62, 0.05, 0.25)] = 0.45       # passer-by right
d[(x < 0.16) & (y > 0.12)] = 0.85               # blurred passer-by left edge
d[(x > 0.88) & (y > 0.12)] = 0.85               # blurred passer-by right edge
save("shot01_depth.png", d)

# shot02 (Cyber-Noir panel 2): overhead. wet ground far, man rising toward camera, canopy nearest
d = 0.05 + y * 0.1
d[ellipse(0.53, 0.55, 0.12, 0.17)] = 0.35       # coat / shoulders
d[ellipse(0.5, 0.3, 0.21, 0.13)] = 0.6          # canopy
d[ellipse(0.06, 0.55, 0.12, 0.3)] = 0.75        # passer-by left (near, blurred)
d[ellipse(0.92, 0.8, 0.16, 0.25)] = 0.75        # passer-by right
save("shot02_depth.png", d, blur=14)

# shot03 (Cyber-Noir panel 3): face-on under umbrella. Straight things (canopy rim, pole) need constant
# depth along them or the displacement bends them: the canopy follows the rim and sits at the head's depth,
# the pole is a straight strip running past the frame edge.
d = np.full((N, N), 0.08)
d[poly([(0, 0), (1, 0), (1, 0.33), (0.987, 0.36), (0.8, 0.4), (0.71, 0.42), (0.3, 0.42),
        (0.178, 0.47), (0, 0.62)])] = 0.8              # canopy, down to the rim
d[ellipse(0.54, 0.45, 0.22, 0.27)] = 0.82   # head + hair
d[ellipse(0.52, 1.02, 0.55, 0.36)] = 0.9    # shoulders / coat
save("shot03_depth.png", d, blur=16, lines=[(0.149, -0.1, 0.3235, 1.1, 0.02, (0.6, 0.9))])  # umbrella shaft, pinned straight

# ---- shots 04-09: "Noir Rain and Smoke" panels (~2.7:1). Depth maps stay square: they are
# sampled by uv, so every coordinate below is in uv (0..1 across the wide frame). ----

# shot04: lighter close-up. hand + lighter nearest, face mid, sofa/room far
d = np.full((N, N), 0.1)
d[ellipse(0.75, 0.62, 0.3, 0.3)] = 0.3          # sofa right
d[ellipse(0.47, 0.3, 0.12, 0.3)] = 0.45         # face (soft focus)
d[ellipse(0.3, 0.78, 0.3, 0.3)] = 0.5           # arm / coat
d[ellipse(0.53, 0.8, 0.1, 0.32)] = 0.9          # hand
d[ellipse(0.585, 0.6, 0.035, 0.08)] = 0.95      # lighter
save("shot04_depth.png", d, blur=12)

# shot05: head tilted back exhaling. face near, smoke mid, rain bokeh far
d = np.full((N, N), 0.08)
d[ellipse(0.22, 0.25, 0.15, 0.3)] = 0.35        # smoke
d[ellipse(0.68, 0.5, 0.15, 0.5)] = 0.65         # hair / back of head
d[ellipse(0.53, 0.45, 0.2, 0.5)] = 0.8          # face
d[ellipse(0.45, 0.92, 0.12, 0.2)] = 0.75        # neck
save("shot05_depth.png", d, blur=14)

# shot06 (hi-res 16:9 render "Rainy Noir Hacker at Night"): drinking at the desk. window far, man mid,
# bottles/glasses + table edge near, monitor on the right edge
d = np.full((N, N), 0.05)
d[(x < 0.27) & (y > 0.36)] = 0.6                 # bottles + glasses left
d[(x < 0.5) & (y > 0.8)] = 0.8                   # table edge, front left
d[(x > 0.78) & (y > 0.56) & (y < 0.75)] = 0.4    # desk right (glass, keyboard)
d[ellipse(0.81, 0.26, 0.04, 0.05)] = 0.35        # lamp
d[ellipse(0.31, 0.58, 0.04, 0.16)] = 0.45        # chair back
d[ellipse(0.56, 0.68, 0.24, 0.36)] = 0.55        # body
d[ellipse(0.5, 0.3, 0.07, 0.15)] = 0.55          # head + hair
d[ellipse(0.62, 0.25, 0.06, 0.07)] = 0.62        # bottle + hand at the mouth
d[ellipse(0.68, 0.38, 0.05, 0.1)] = 0.58         # forearm
d[ellipse(0.88, 0.88, 0.14, 0.14)] = 0.7         # legs, lower right
save("shot06_depth.png", d, blur=12, stamps=[(0.9, 0.24, 1.0, 0.56, 0.3)])

# shot07: still life. bottles + ashtray near, monitor bokeh far
d = np.full((N, N), 0.1)
d[y > 0.6] = 0.35 + (y[y > 0.6] - 0.6) * 1.2    # table rising toward camera
d[ellipse(0.41, 0.48, 0.05, 0.22)] = 0.6        # can
d[(x < 0.26) & (y < 0.8)] = 0.85                # bottles left
d[ellipse(0.25, 0.78, 0.16, 0.13)] = 0.8        # ashtray
d[ellipse(0.68, 0.78, 0.11, 0.08)] = 0.65       # phone
save("shot07_depth.png", d, blur=12)

# shot08 (hi-res room, 16:9 uv): window wall far, shelves + desks mid, man in the chair, legs/shoes nearest
d = np.full((N, N), 0.05)
d[(x < 0.25)] = 0.35                            # shelves + cabinet left
d[ellipse(0.17, 0.39, 0.055, 0.09)] = 0.45      # speaker
d[(x > 0.72) & (y > 0.2) & (y < 0.5)] = 0.3     # desk, monitor, bottles right
d[(x > 0.24) & (x < 0.36) & (y > 0.36) & (y < 0.52)] = 0.28  # desk behind left
d[ellipse(0.45, 0.48, 0.12, 0.3)] = 0.5         # man + chair
d[ellipse(0.42, 0.24, 0.05, 0.09)] = 0.48       # head
d[ellipse(0.6, 0.62, 0.22, 0.22)] = 0.65        # legs
d[ellipse(0.75, 0.86, 0.15, 0.1)] = 0.85        # shoes
d[(y > 0.82)] = np.maximum(d[(y > 0.82)], 0.55 + (y[(y > 0.82)] - 0.82) * 1.5)  # floor toward camera
save("shot08_depth.png", d, blur=12, stamps=[(0.778, 0.225, 0.89, 0.42, 0.3)])

# shot09: looking into the camera. face near, bokeh far
d = np.full((N, N), 0.08)
d[ellipse(0.55, 0.3, 0.25, 0.4)] = 0.7          # hair
d[ellipse(0.55, 0.62, 0.15, 0.4)] = 0.85        # face
d[ellipse(0.6, 1.02, 0.35, 0.15)] = 0.8         # shoulders
save("shot09_depth.png", d, blur=14)
print("ok")
