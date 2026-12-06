"""Crop a storyboard grid (any rows x cols, dark gutters) into plates at native size.

Usage: python3 scripts/crop_grid.py <grid.png> public/plates shot04 shot05 ...
Cells are read left-to-right, top-to-bottom; one name per cell ('-' skips a cell).
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image


def spans(profile, thresh=8, min_len=50):
    content = profile >= thresh
    out, start = [], None
    for i, c in enumerate(content):
        if c and start is None:
            start = i
        elif not c and start is not None:
            if i - start > min_len:
                out.append((start, i))
            start = None
    if start is not None and len(content) - start > min_len:
        out.append((start, len(content)))
    return out


src, out, names = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3:]
im = Image.open(src).convert("RGB")
g = np.asarray(im.convert("L")).astype(float)
xs, ys = spans(g.mean(0)), spans(g.mean(1))
cells = [(x0, y0, x1, y1) for y0, y1 in ys for x0, x1 in xs]
assert len(cells) >= len(names), (len(cells), xs, ys)
for (x0, y0, x1, y1), name in zip(cells, names):
    if name == "-":
        continue
    cell = im.crop((x0 + 2, y0 + 2, x1 - 2, y1 - 2))
    cell.save(out / f"{name}.jpg", quality=92)
    print(name, cell.size)
