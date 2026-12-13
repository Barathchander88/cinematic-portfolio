# Builds the bases for project cards 13 and 14, which have no counterpart in
# the reference. Each is cut from the food card (the cleanest, most frontal of
# the far row): its screen frame, nav and button are kept, the neighbouring
# cards' slivers are cropped away, and the artwork panel on the right is
# repainted with a procedural image in the same low-key, glowing style.
# The results go into assets_src/s4_cards_orig/ next to the other originals,
# so tools/retitle_s4.py sets their titles exactly like the rest.
#
# Needs: opencv-python, numpy.

import os

import cv2
import numpy as np

ROOT = os.path.join(os.path.dirname(__file__), "..")
ORIG = os.path.join(ROOT, "assets_src", "s4_cards_orig")
BASE = os.path.join(ORIG, "p07_food.png")

CROP = (28, 45, 178, 172)          # x0, y0, x1, y1 in the food sprite
ART = (101, 60, 169, 160)          # artwork panel, food-sprite px
SS = 4


def roadmap(w, h):
    """Learning OS: a glowing roadmap of connected nodes, amber on black."""
    W, H = w * SS, h * SS
    img = np.zeros((H, W, 3), np.float32)
    img[:] = (14, 12, 11)
    pts = [(0.18, 0.86), (0.42, 0.72), (0.26, 0.55), (0.58, 0.46),
           (0.40, 0.30), (0.74, 0.24), (0.62, 0.10)]
    P = [(int(x * W), int(y * H)) for x, y in pts]
    lines = np.zeros((H, W), np.float32)
    for a, b in zip(P, P[1:]):
        cv2.line(lines, a, b, 1.0, max(1, SS // 2), cv2.LINE_AA)
    # side branches: what you could learn next
    for a, d in [(P[1], (0.78, 0.80)), (P[3], (0.86, 0.56)), (P[4], (0.12, 0.22))]:
        cv2.line(lines, a, (int(d[0] * W), int(d[1] * H)), 0.45, max(1, SS // 3),
                 cv2.LINE_AA)
        cv2.circle(lines, (int(d[0] * W), int(d[1] * H)), int(SS * 1.6), 0.5, -1,
                   cv2.LINE_AA)
    nodes = np.zeros((H, W), np.float32)
    for k, p in enumerate(P):
        r = int(SS * (2.6 if k == len(P) - 1 else 2.0))
        cv2.circle(nodes, p, r, 1.0, -1, cv2.LINE_AA)
    amber = np.float32([60, 150, 245])
    core = np.clip(lines * 0.8 + nodes, 0, 1)
    glow = cv2.GaussianBlur(core, (0, 0), SS * 3.0)
    img += amber * glow[..., None] * 1.4
    img += amber * core[..., None]
    img += np.float32([200, 230, 255]) * nodes[..., None] * 0.6
    # faint vertical haze, like the reference's art panels
    yy = np.linspace(1.0, 0.55, H, dtype=np.float32)[:, None, None]
    img *= yy
    return cv2.resize(np.clip(img, 0, 255), (w, h), interpolation=cv2.INTER_AREA)


def water(w, h):
    """Nila Aqua: a drop falling into still water, cold blue on black."""
    W, H = w * SS, h * SS
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    img = np.zeros((H, W, 3), np.float32)
    img[:] = (22, 14, 8)
    cx, cy = 0.5 * W, 0.74 * H
    # ripples: ellipses (the surface is seen at a grazing angle)
    d = np.sqrt(((xx - cx) / 1.0) ** 2 + ((yy - cy) / 0.32) ** 2)
    rings = np.zeros_like(d)
    for k, r in enumerate(np.linspace(0.10, 0.62, 5) * W):
        rings += np.exp(-((d - r) / (SS * 0.9)) ** 2) * (1.0 - k * 0.16)
    surface = (yy > cy - 0.20 * H).astype(np.float32)
    surface = cv2.GaussianBlur(surface, (0, 0), SS * 4)
    blue = np.float32([235, 170, 70])
    img += blue * rings[..., None] * 0.9 * surface[..., None]
    img += np.float32([120, 60, 20]) * surface[..., None] * 0.35
    # the drop
    drop = np.zeros((H, W), np.float32)
    dx, dy, r = int(cx), int(0.34 * H), int(0.085 * W)
    cv2.circle(drop, (dx, dy), r, 1.0, -1, cv2.LINE_AA)
    tri = np.int32([(dx - int(r * 0.92), dy - int(r * 0.35)),
                    (dx + int(r * 0.92), dy - int(r * 0.35)),
                    (dx, dy - int(r * 2.6))])
    cv2.fillConvexPoly(drop, tri, 1.0, cv2.LINE_AA)
    glow = cv2.GaussianBlur(drop, (0, 0), SS * 3)
    img += blue * glow[..., None] * 0.9
    img = img * (1 - drop[..., None]) + np.float32([255, 225, 170]) * drop[..., None] * 0.85
    # splash crown at the impact point
    crown = np.exp(-(((xx - cx) / (SS * 6)) ** 2 + ((yy - cy) / (SS * 2)) ** 2))
    img += np.float32([255, 235, 200]) * crown[..., None] * 0.8
    return cv2.resize(np.clip(img, 0, 255), (w, h), interpolation=cv2.INTER_AREA)


def build(name, art_fn):
    src = cv2.imread(BASE, cv2.IMREAD_UNCHANGED)
    out = src.copy()
    x0, y0, x1, y1 = ART
    w, h = x1 - x0, y1 - y0
    art = art_fn(w, h)
    art = cv2.GaussianBlur(art, (0, 0), 0.45)         # the reference's softness
    # blend in with soft edges so the panel sits inside the screen frame
    m = np.zeros((h, w), np.float32)
    m[2:-2, 2:-2] = 1
    m = cv2.GaussianBlur(m, (0, 0), 1.6)[..., None]
    region = out[y0:y1, x0:x1, :3].astype(np.float32)
    out[y0:y1, x0:x1, :3] = np.clip(region * (1 - m) + art * m, 0, 255).astype(np.uint8)

    cx0, cy0, cx1, cy1 = CROP
    out = out[cy0:cy1, cx0:cx1].copy()
    # feather the new crop edge so no hard sprite border shows on the page
    H, W = out.shape[:2]
    f = np.ones((H, W), np.float32)
    f[:, :6] = 0
    f[:, -6:] = 0
    f[:6, :] = 0
    f[-6:, :] = 0
    f = cv2.GaussianBlur(f, (0, 0), 3.0)
    out[..., 3] = (out[..., 3].astype(np.float32) * f).astype(np.uint8)
    cv2.imwrite(os.path.join(ORIG, name + ".png"), out)
    print("built", name, out.shape[1], "x", out.shape[0])


build("p13_learning", roadmap)
build("p14_aqua", water)
