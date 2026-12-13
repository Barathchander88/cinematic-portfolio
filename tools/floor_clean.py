"""Remove the old logos' reflections from the wet floor of the tools film.

The generated clip mirrors every tile's ORIGINAL logo and caption in the
puddles below it - purple, cyan, green and yellow blobs and garbled text that
the re-faced tiles no longer match. The floor's own light is either dim
grey-teal or the warm red-orange of the ribbon and sparks, so anything inside
a tile's reflection zone that is brighter than the surrounding floor and NOT
warm is a stale reflection. Those pixels are filled from the surrounding floor
by normalised convolution (a blur that ignores the masked pixels), feathered
so nothing pops.

Used by retile_universe.py on each 1920x1080 frame; run directly to preview
on stills:  python tools/floor_clean.py in.jpg [more.jpg ...]  -> *_clean.jpg
"""
import sys

import cv2
import numpy as np

FLOOR_Y = 850          # output px: below this is floor (tiles end above it)


def stale_mask(frame, zone):
    """Soft 0..1 mask of stale reflections inside `zone` (uint8 0/1, HxW)."""
    hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
    h = hsv[..., 0]
    s = hsv[..., 1].astype(np.float32)
    v = hsv[..., 2].astype(np.float32)
    warm = (h < 22) | (h > 160)
    # local floor brightness, robust to the small bright marks themselves
    bg = cv2.GaussianBlur(cv2.medianBlur(hsv[..., 2], 31).astype(np.float32), (0, 0), 6)
    colour = ~warm & (s > 55) & (v > bg + 10)       # logo-coloured blobs
    glyph = ~warm & (v > bg + 20)                   # pale caption text
    m = ((colour | glyph) & (zone > 0)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8))
    m = cv2.dilate(m, np.ones((7, 7), np.uint8))
    return np.clip(cv2.GaussianBlur(m.astype(np.float32), (0, 0), 3) * 1.4, 0, 1)


def fill(frame, m, sigma=12):
    """Floor colour from around the mask: blur(I*(1-m)) / blur(1-m)."""
    f = frame.astype(np.float32)
    keep = (1 - m)[..., None]
    num = cv2.GaussianBlur(f * keep, (0, 0), sigma)
    den = cv2.GaussianBlur(keep, (0, 0), sigma)[..., None] if keep.ndim == 2 else \
        cv2.GaussianBlur(keep[..., 0], (0, 0), sigma)[..., None]
    bg = num / np.maximum(den, 1e-3)
    return f * keep + bg * m[..., None]


def clean_floor(frame, zone):
    """frame: HxWx3 uint8 BGR. zone: HxW uint8, 1 where reflections may be."""
    y0 = FLOOR_Y
    sub = frame[y0:]
    m = stale_mask(sub, zone[y0:])
    if m.max() < 0.01:
        return frame
    out = frame.copy()
    out[y0:] = np.clip(fill(sub, m), 0, 255).astype(np.uint8)
    return out


if __name__ == "__main__":
    for p in sys.argv[1:]:
        img = cv2.imread(p)
        zone = np.ones(img.shape[:2], np.uint8)
        cv2.imwrite(p.rsplit(".", 1)[0] + "_clean.jpg", clean_floor(img, zone),
                    [cv2.IMWRITE_JPEG_QUALITY, 95])
