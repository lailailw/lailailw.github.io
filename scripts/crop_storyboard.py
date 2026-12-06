"""Crop a 3x3 storyboard into placeholder plates. Gutters are detected automatically.

Usage:
  python3 scripts/crop_storyboard.py <storyboard.png> public/plates            # all 9 -> shot01..09.jpg
  python3 scripts/crop_storyboard.py <storyboard.png> public/plates 3 shot03   # only cell 3 -> shot03.jpg
Placeholders only: replace with hi-res renders later (same file names).
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image


def spans(profile, thresh=8):
    """Return 3 (start, end) content spans separated by dark gutters."""
    content = profile >= thresh
    out, start = [], None
    for i, c in enumerate(content):
        if c and start is None:
            start = i
        elif not c and start is not None:
            if i - start > 50:
                out.append((start, i))
            start = None
    if start is not None and len(content) - start > 50:
        out.append((start, len(content)))
    assert len(out) == 3, out
    return out


src, out = Path(sys.argv[1]), Path(sys.argv[2])
only = int(sys.argv[3]) if len(sys.argv) > 3 else None
name = sys.argv[4] if len(sys.argv) > 4 else None
out.mkdir(parents=True, exist_ok=True)
im = Image.open(src).convert("RGB")
g = np.asarray(im.convert("L")).astype(float)
xs, ys = spans(g.mean(0)), spans(g.mean(1))
n = 0
for y0, y1 in ys:
    for x0, x1 in xs:
        n += 1
        if only and n != only:
            continue
        cell = im.crop((x0 + 2, y0 + 2, x1 - 2, y1 - 2)).resize((1024, 1024), Image.LANCZOS)
        cell.save(out / f"{name or f'shot{n:02d}'}.jpg", quality=90)
print("ok")
