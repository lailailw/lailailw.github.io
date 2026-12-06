"""Fade the smoke painted into shot05 so the live smoke reads on its own.

Smoke there is a light, low-saturation veil over dark bokeh. We estimate the background
under it (erode thin wisps away, then blur), and pull smoke pixels toward that background
inside a feathered region left of his face (never touching nose, lips or chin).

Usage: python3 scripts/clean_smoke.py <shot05_with_smoke.jpg> public/plates/shot05.jpg [strength]
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

src, dst = sys.argv[1], sys.argv[2]
k = float(sys.argv[3]) if len(sys.argv) > 3 else 0.95

im0 = Image.open(src).convert("RGB")
w, h = im0.size


def clean(im):
    a = np.asarray(im).astype(float)

    # background estimate: min filter removes wisps, blur smooths the blockiness
    bg = im.filter(ImageFilter.MinFilter(45)).filter(ImageFilter.GaussianBlur(30))
    b = np.asarray(bg).astype(float)

    # smoke strength: brighter than background and greyish
    lum = a.mean(2)
    blum = b.mean(2)
    sat = a.max(2) - a.min(2)
    strength = np.clip((lum - blum - 4) / 25, 0, 1) * np.clip(1 - sat / 70, 0, 1)

    # region left of the face (uv boundary measured on the 830x307 panel)
    v = np.linspace(0, 1, h)[:, None]
    u = np.linspace(0, 1, w)[None, :]
    edge = np.interp(v, [0, 0.18, 0.3, 0.38, 0.48, 0.7, 1], [0.44, 0.385, 0.375, 0.345, 0.32, 0.3, 0.3])
    region = ((u < edge) & (v < 0.75)).astype(np.uint8) * 255
    region = np.asarray(Image.fromarray(region).filter(ImageFilter.GaussianBlur(10))).astype(float) / 255
    m = np.asarray(Image.fromarray((strength * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2))).astype(float) / 255
    m = (m * region * k)[..., None]

    out = a * (1 - m) + b * m
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


# two passes: the first background estimate still holds some smoke; the second removes the ghost
out = clean(clean(im0))
out.save(dst, quality=92)
print("ok", src, "->", dst)
