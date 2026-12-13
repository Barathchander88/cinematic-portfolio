# Builds the finale from a single portrait on a flat red background.
#
#   assets_src/me_portrait.png   the source: a monochrome subject on flat red
#
# Writes
#   public/fin/plate.jpg   red fog + the giant cream wordmark (NAME below)
#   public/fin/man.png     the subject, keyed off the red, graded into the scene
#   public/fin/fin.json    his box in the 1600x900 frame
#   assets_src/footer_me.jpg   the assembled frame, for review
#
# The key is a colour-difference key, which is exact for this kind of source:
# the backdrop is pure red (R high, G and B ~0) and the subject is grey, so a
# pixel's (R - G) excess is precisely the share of backdrop in it. Hair strands
# keep their true coverage and come out with no red fringe.
#
# Needs: opencv-python, numpy, pillow, fonttools, brotli.

import io
import json
import os
import sys

import cv2
import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

NAME = sys.argv[1] if len(sys.argv) > 1 else "BARATH"

ROOT = os.path.join(os.path.dirname(__file__), "..")
SRC = os.path.join(ROOT, "assets_src", "me_portrait.png")
FIN = os.path.join(ROOT, "public", "fin")
W, H = 1600, 900
rng = np.random.default_rng(7)


# ---- the key ---------------------------------------------------------------
src = cv2.imread(SRC).astype(np.float32)
b, g, r = src[..., 0], src[..., 1], src[..., 2]
bg_r = float(np.median(src[:40, :40, 2]))           # the backdrop's red level
alpha = 1.0 - np.clip((r - (g + b) * 0.5) / bg_r, 0, 1)
alpha = np.clip((alpha - 0.04) / 0.92, 0, 1)        # crush key noise at both ends
grey = (g + b) * 0.5 / np.maximum(alpha, 1e-3)      # unmix: the subject is grey
grey = np.clip(np.where(alpha > 0.02, grey, 0), 0, 255)
sh, sw = alpha.shape


def extend_shoulders(a, v, pad):
    """The source crops his shoulders at its side edges. Carry the edge
    columns outward and let them fall off, so the torso dissolves into shadow
    instead of ending in a vertical cut."""
    # the edge columns are smoothed down the frame first: carried outward raw,
    # every fold and stitch in them would smear into a horizontal streak
    def edges(x):
        cols = np.stack([x[:, :8].mean(1), x[:, -8:].mean(1)], 1)
        cols = cv2.GaussianBlur(cols.astype(np.float32), (1, 0), sigmaX=0.1,
                                sigmaY=45)
        return cols[:, :1], cols[:, 1:]
    al, ar = edges(a)
    vl, vr = edges(v)
    ramp = (np.linspace(0, 1, pad) ** 1.6)[None, :]
    a = np.hstack([al * ramp, a, ar * ramp[:, ::-1]])
    v = np.hstack([np.repeat(vl, pad, 1) * 0.6, v, np.repeat(vr, pad, 1) * 0.6])
    # soften the seam where the real crop meets the carried-out shadow
    seam = np.ones(a.shape[1], np.float32)
    k = 40
    seam[pad:pad + k] = np.linspace(0.75, 1, k)
    seam[-pad - k:-pad] = np.linspace(1, 0.75, k)
    return a * seam[None, :], v


def scaled(a, v, s):
    size = (int(round(a.shape[1] * s)), int(round(a.shape[0] * s)))
    return (cv2.resize(a, size, interpolation=cv2.INTER_AREA),
            cv2.resize(v, size, interpolation=cv2.INTER_AREA))


def font_path():
    f = TTFont(os.path.join(ROOT, "public", "fonts", "anton-400.woff2"))
    f.flavor = None
    buf = io.BytesIO()
    f.save(buf)
    buf.seek(0)
    return buf


def noise(shape, scale, seed):
    """Smooth value noise: blurred white noise at a coarse grid, upsampled."""
    g_ = np.random.default_rng(seed)
    h, w = shape
    small = g_.random((max(2, h // scale), max(2, w // scale))).astype(np.float32)
    big = cv2.resize(small, (w, h), interpolation=cv2.INTER_CUBIC)
    return cv2.GaussianBlur(big, (0, 0), scale * 0.35)


def fog(shape):
    f = (noise(shape, 220, 1) * 0.5 + noise(shape, 90, 2) * 0.3
         + noise(shape, 35, 3) * 0.2)
    f = (f - f.min()) / (f.max() - f.min())
    return f


def wordmark(text, box):
    """The word in Anton, stretched to fill the measured ink box of the
    reference's title (x0, y0, x1, y1), as a 0..1 coverage mask."""
    x0, y0, x1, y1 = box
    capH = y1 - y0
    probe = 1000
    fnt = ImageFont.truetype(font_path(), probe)
    tmp = Image.new("L", (probe * (len(text) + 1), probe * 2), 0)
    d = ImageDraw.Draw(tmp)
    d.text((probe // 4, probe // 4), text, font=fnt, fill=255)
    arr = np.array(tmp)
    ys, xs = np.nonzero(arr > 127)
    ink = arr[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    ink = cv2.resize(ink, (x1 - x0, capH), interpolation=cv2.INTER_AREA)
    m = np.zeros((H, W), np.float32)
    m[y0:y1, x0:x1] = ink.astype(np.float32) / 255.0
    return m


# ---- the plate -------------------------------------------------------------
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
fz = fog((H, W))

# the dark world, with a red furnace behind the subject
d = np.sqrt(((xx - 800) / 620) ** 2 + ((yy - 400) / 430) ** 2)
furnace = np.clip(1.0 - d, 0, 1) ** 1.7
haze = np.clip(1.0 - np.sqrt(((xx - 800) / 900) ** 2 + ((yy - 60) / 260) ** 2), 0, 1)
red = np.array([10, 14, 190], np.float32)               # BGR
plate = np.zeros((H, W, 3), np.float32) + np.array([3, 3, 9], np.float32)
plate += red[None, None, :] * (furnace * (0.55 + 0.6 * fz))[..., None]
plate += red[None, None, :] * (haze * 0.35 * fz)[..., None]

# the title: cream lit from above, sinking into red toward the floor
mask = wordmark(NAME, (308, 42, 1296, 770))
grunge = cv2.imread(os.path.join(ROOT, "public", "tex", "grunge.png"), 0)
grunge = np.tile(grunge, (H // 512 + 1, W // 512 + 1))[:H, :W].astype(np.float32) / 255
cream = np.array([226, 236, 252], np.float32)            # BGR
ember = np.array([8, 14, 150], np.float32)
light = np.clip(1.0 - (yy - 40) / 760, 0, 1) ** 0.85     # top-lit
light *= np.clip(1.0 - np.abs(xx - 800) / 1300, 0, 1) ** 0.5
light = np.clip(light * (1.05 + 0.3 * fz), 0, 1)
letters = ember[None, None, :] * (1 - light[..., None]) + cream[None, None, :] * light[..., None]
letters *= (0.84 + 0.16 * grunge)[..., None]             # worn paper
letters += red[None, None, :] * (furnace * 0.35)[..., None]
plate = plate * (1 - mask[..., None]) + letters * mask[..., None]

# soft bloom off the bright letters into the fog
bloom = cv2.GaussianBlur(plate * mask[..., None] * light[..., None], (0, 0), 18)
plate += bloom * 0.25

# the floor goes to black, so his torso can fall into it
floor = np.clip((yy - 560) / 340, 0, 1) ** 1.3
pool = np.clip(1.0 - np.abs(xx - 800) / 520, 0, 1)
plate *= (1 - floor * (0.55 + 0.4 * pool))[..., None]
plate = np.clip(plate + rng.normal(0, 1.6, plate.shape), 0, 255)

# ---- the subject, graded into the room ------------------------------------
S = 0.56
TOP = 120                                   # where the top of his hair lands
FACE_X = 545                                # face centre in the source
PAD = 260
a_e, v_e = extend_shoulders(alpha, grey, PAD)
a2, v2 = scaled(a_e, v_e, S * 2)            # man.png at 2x for crisp upscales
hair_top = int(np.argmax(alpha.max(axis=1) > 0.5))
x0 = int(round(800 - (FACE_X + PAD) * S))
y0 = int(round(TOP - hair_top * S))
bw = int(round(a_e.shape[1] * S))
bh = H - y0
crop_h = int(round(bh * 2))
a2, v2 = a2[:crop_h], v2[:crop_h]
if a2.shape[0] < crop_h:                    # source shorter than the frame
    padb = crop_h - a2.shape[0]
    a2 = np.pad(a2, ((0, padb), (0, 0)), mode="edge")
    v2 = np.pad(v2, ((0, padb), (0, 0)), mode="edge")

# grade: deep blacks, warm highlights, red ambient in the shadows
t = (v2 / 255.0) ** 1.12 * 0.92
man = np.stack([t * 0.80, t * 0.86, t * 1.0], -1) * 255
man += np.array([2, 2, 26], np.float32) * (1 - t)[..., None]
# red rim where the furnace wraps his silhouette
inner = cv2.GaussianBlur(cv2.erode(a2, np.ones((9, 9), np.uint8)), (0, 0), 6)
rim = np.clip(a2 - inner, 0, 1)
man += np.array([20, 40, 255], np.float32) * (rim * 0.55)[..., None]
# lower torso darkens into the floor
yy2 = np.mgrid[0:crop_h, 0:a2.shape[1]][0].astype(np.float32) / 2 + y0
man *= (1 - np.clip((yy2 - 600) / 300, 0, 1) * 0.55)[..., None]
man = np.clip(man, 0, 255)
pre = man * a2[..., None]                    # premultiplied, as the site blends

os.makedirs(FIN, exist_ok=True)
rgba = np.dstack([np.clip(man, 0, 255), a2 * 255]).astype(np.uint8)
cv2.imwrite(os.path.join(FIN, "man.png"), rgba)
cv2.imwrite(os.path.join(FIN, "plate.jpg"), plate.astype(np.uint8),
            [cv2.IMWRITE_JPEG_QUALITY, 92])
with open(os.path.join(FIN, "fin.json"), "w") as f:
    json.dump({"man": [x0, y0, bw, bh], "size": [W, H]}, f)

# review composite
small_a = cv2.resize(a2, (bw, bh), interpolation=cv2.INTER_AREA)
small_m = cv2.resize(man, (bw, bh), interpolation=cv2.INTER_AREA)
comp = plate.copy()
cx0, cx1 = max(0, x0), min(W, x0 + bw)
sa = small_a[:, cx0 - x0:cx1 - x0, None]
comp[y0:, cx0:cx1] = comp[y0:, cx0:cx1] * (1 - sa) + small_m[:, cx0 - x0:cx1 - x0] * sa
cv2.imwrite(os.path.join(ROOT, "assets_src", "footer_me.jpg"), comp.astype(np.uint8),
            [cv2.IMWRITE_JPEG_QUALITY, 92])

# Frame 2 ("footer 2nd image.jpg") is built from the full-body photo by
# tools/build_frame2.py.

print(json.dumps({"name": NAME, "man": [x0, y0, bw, bh]}))
