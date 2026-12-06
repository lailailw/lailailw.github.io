"""Widen a square placeholder plate to 16:9 by growing soft bokeh off one side.

The added strip is a mirrored copy of the plate's edge, heavily blurred and darkened toward
the outer edge, feathered into the original. Good enough for out-of-focus city backgrounds;
replace with a real wide render later.

Usage: python3 scripts/extend_plate.py public/plates shot03 right [width] [out_name]
       -> shot03_wide.jpg and shot03_wide_depth.png (depth strip = far background)
Run twice to grow both sides, e.g. shot09 left 1820, then shot09_wide right 2140 shot09_wide2.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

out, name, side = Path(sys.argv[1]), sys.argv[2], sys.argv[3]
W = int(sys.argv[4]) if len(sys.argv) > 4 else 1820  # 16:9 at 1024 tall
dst = sys.argv[5] if len(sys.argv) > 5 else f"{name}_wide"

def widen(im, blur, darken, fill=None):
    w, h = im.size
    add = W - w
    if fill is None:
        src = im.crop((w - add, 0, w, h) if side == "right" else (0, 0, add, h))
        strip = src.transpose(Image.FLIP_LEFT_RIGHT).filter(ImageFilter.GaussianBlur(blur))
    else:
        strip = Image.new(im.mode, (add, h), fill)
    a = np.asarray(strip).astype(float)
    x = np.linspace(0, 1, add)  # 0 at the seam, 1 at the outer edge
    if side == "left":
        x = x[::-1]
    shade = 1 - darken * x ** 1.3
    a *= shade[None, :, None] if a.ndim == 3 else shade[None, :]
    strip = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    canvas = Image.new(im.mode, (W, h))
    ox, sx = (0, w) if side == "right" else (add, 0)
    canvas.paste(strip, (sx, 0))
    # feather the seam: blend the last 90 px of the original into the strip
    f = 90
    orig = np.asarray(im).astype(float)
    cv = np.asarray(canvas).astype(float)
    canvas_arr = cv.copy()
    canvas_arr[:, ox:ox + w] = orig
    ramp = np.linspace(0, 1, f)
    if side == "right":
        seam = slice(w - f, w)
        t = ramp
        blurred_edge = np.asarray(im.filter(ImageFilter.GaussianBlur(blur))).astype(float)[:, w - f:w]
    else:
        seam = slice(add, add + f)
        t = ramp[::-1]
        blurred_edge = np.asarray(im.filter(ImageFilter.GaussianBlur(blur))).astype(float)[:, 0:f]
    t = t[None, :, None] if orig.ndim == 3 else t[None, :]
    canvas_arr[:, seam] = canvas_arr[:, seam] * (1 - t) + blurred_edge * t
    return Image.fromarray(np.clip(canvas_arr, 0, 255).astype(np.uint8))

img = Image.open(out / f"{name}.jpg").convert("RGB")
widen(img, blur=22, darken=0.55).save(out / f"{dst}.jpg", quality=90)

dep = Image.open(out / f"{name}_depth.png").convert("L").resize(img.size)
bg = int(np.median(np.asarray(dep)[:, -40:] if side == "right" else np.asarray(dep)[:, :40]))
widen(dep, blur=8, darken=0, fill=bg).save(out / f"{dst}_depth.png")
print("ok", W)
