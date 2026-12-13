# SUPERSEDED: the live frame 2 is now the generated photo
# assets_src/frame2_generated.png, cropped to 16:9 and resized to 1600x900.
# Running this script overwrites it with the older composite.
#
# Builds the finale's second frame ("footer 2nd image.jpg", 1600x900) from a
# full-body photo on a plain white background:
#
#   assets_src/me_lean.png       the subject leaning, arm resting at shoulder
#                                height, legs crossed, on white
#
#   assets_src/frame2_reference.jpg   the original frame: a man leaning on a
#                                     red sports car, cream/red split wall
#
# The set IS the reference frame, with its original subject removed: the car
# door and floor are rebuilt row by row from the car on either side of him
# (the body lines are horizontal, so they continue unbroken), and the wall
# above the car is refilled from the clean wall around it. The cleaned set is
# kept as assets_src/frame2_plate.jpg for review. The new subject then stands
# in front of the car where the old one leaned, graded into the red light,
# with a wall shadow and a contact shadow.
#
# Needs: opencv-contrib-python (cv2.ximgproc), numpy.

import os

import cv2
import numpy as np

ROOT = os.path.join(os.path.dirname(__file__), "..")
SRC = os.path.join(ROOT, "assets_src", "me_lean.png")
OUT = os.path.join(ROOT, "footer 2nd image.jpg")
W, H = 1600, 900
rng = np.random.default_rng(11)

REF = os.path.join(ROOT, "assets_src", "frame2_reference.jpg")
PLATE = os.path.join(ROOT, "assets_src", "frame2_plate.jpg")

# the original subject, outlined generously (frame px); only his dark/skin
# pixels inside it are removed, so the car badge and wheel are never touched
OLD = [(870, 150), (1015, 150), (1025, 250), (1005, 290), (1100, 318),
       (1115, 350), (1095, 445), (1055, 450), (1040, 395), (1000, 370),
       (995, 480), (995, 700), (965, 790), (950, 855), (760, 855), (762, 770),
       (795, 700), (800, 570), (795, 505), (748, 495), (745, 340), (800, 255),
       (865, 250)]
CAR_TOP = 472                      # above this row the fill is wall, not car

# ---- his placement ------------------------------------------------------------
# He rests his forearm on the car's roof edge where the old subject's arm lay:
# the top of his elbow is pinned there and his scale is set so his soles land
# on the floor in front of the car.
ELBOW_AT = (1112, 348)             # frame px: the roof edge by the window
SOLE_Y = 864                       # shoes on the floor in front of the car


def key_white(img):
    """Alpha for a dark subject on a white seamless, plus the unmixed colour."""
    f = img.astype(np.float32)
    lab = cv2.cvtColor(img, cv2.COLOR_BGR2LAB).astype(np.float32)
    L, A, B = lab[..., 0], lab[..., 1] - 128, lab[..., 2] - 128
    plate = float(np.median(np.concatenate([L[:30].ravel(), L[:, :30].ravel(),
                                            L[:, -30:].ravel()])))
    dist = np.maximum(plate - L, 0) + 2.0 * np.sqrt(A * A + B * B)

    fg = (dist > 38).astype(np.uint8)
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, lab_c, st, _ = cv2.connectedComponentsWithStats(fg, 8)
    fg = (lab_c == 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))).astype(np.uint8)
    # small enclosed holes are the subject's own highlights (teeth, glints);
    # large ones would be backdrop seen through a gap, so they stay open
    inv = 1 - fg
    n, lab_h, st_h, _ = cv2.connectedComponentsWithStats(inv, 4)
    border = set(np.unique(np.concatenate([lab_h[0], lab_h[-1], lab_h[:, 0],
                                           lab_h[:, -1]])))
    # (the gaps between his arms and body are enclosed too, but they are
    # bigger and pure backdrop white, so they are told apart by both)
    for i in range(1, n):
        if i in border:
            continue
        m = lab_h == i
        area = st_h[i, cv2.CC_STAT_AREA]
        if area < 600 or (area < 4000 and L[m].mean() < plate - 25):
            fg[m] = 1

    # fractional coverage only in a band around the solid silhouette (hair)
    band = cv2.dilate(fg, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    a = fg.astype(np.float32)
    soft = np.clip(dist / 70.0, 0, 1)
    edge = (band > 0) & (fg == 0)
    a[edge] = soft[edge]
    guide = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    a = cv2.ximgproc.guidedFilter(guide, a, 3, 1e-4)
    a = np.clip((np.nan_to_num(a) - 0.12) / 0.84, 0, 1)   # choke: no halo

    # unmix the white backdrop out of partly covered pixels
    bgv = float(np.median(f[:30, :30]))
    am = np.maximum(a, 0.15)[..., None]
    col = np.clip((f - (1 - am) * bgv) / am, 0, 255)
    col = np.where(a[..., None] > 0.02, col, 0)
    return a, col


def grade(col, a):
    """Pull the bright high-key photo into the red studio: a touch darker,
    contrastier, with red ambient bounce and a red rim from the wall."""
    c = col / 255.0
    c = np.clip((c - 0.5) * 1.12 + 0.47, 0, 1)
    c = c ** 1.08
    c *= np.float32([0.74, 0.80, 0.97])           # into the scene's red light
    # red bounce from the floor and wall, strongest on the lower body
    h = c.shape[0]
    up = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None, None]
    c += np.float32([0.0, 0.0, 0.05]) * (0.4 + 0.6 * up)
    # rim: the alpha edge, a few px in, lit red (the wall behind him)
    inner = cv2.erode(a, np.ones((5, 5), np.uint8))
    rim = np.clip(a - inner, 0, 1)
    rim = cv2.GaussianBlur(rim, (0, 0), 1.5)[..., None]
    c += np.float32([0.0, 0.02, 0.30]) * rim * 0.6
    return np.clip(c * 255, 0, 255)


def blend(dst, layer, alpha, x0, y0, mode="over", amount=1.0):
    h, w = alpha.shape
    ys0, xs0 = max(0, y0), max(0, x0)
    ys1, xs1 = min(dst.shape[0], y0 + h), min(dst.shape[1], x0 + w)
    if ys1 <= ys0 or xs1 <= xs0:
        return
    a = alpha[ys0 - y0:ys1 - y0, xs0 - x0:xs1 - x0, None] * amount
    if mode == "multiply":                       # shadows: darken toward black
        dst[ys0:ys1, xs0:xs1] *= 1 - a
    else:
        l = layer[ys0 - y0:ys1 - y0, xs0 - x0:xs1 - x0]
        dst[ys0:ys1, xs0:xs1] = dst[ys0:ys1, xs0:xs1] * (1 - a) + l * a


def clean_plate(o):
    """The reference frame with its subject removed."""
    o = o.astype(np.float32)
    h, w = o.shape[:2]
    reg = np.zeros((h, w), np.uint8)
    cv2.fillPoly(reg, [np.int32(OLD)], 255)
    b, g, r = o[..., 0], o[..., 1], o[..., 2]
    m = (((r < 150) | (g > 70)) & (reg > 0)).astype(np.uint8) * 255
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((9, 9), np.uint8))
    m = cv2.dilate(m, np.ones((9, 9), np.uint8)) > 0

    # car door and floor: interpolate each masked run across its row
    out = o.copy()
    for y in range(h):
        xs = np.nonzero(m[y])[0]
        if len(xs) == 0:
            continue
        for run in np.split(xs, np.nonzero(np.diff(xs) > 1)[0] + 1):
            x0, x1 = max(run[0] - 1, 0), min(run[-1] + 1, w - 1)
            ca = o[y, max(0, x0 - 3):x0 + 1].mean(0)
            cb = o[y, x1:min(w, x1 + 4)].mean(0)
            t = np.linspace(0, 1, len(run))[:, None]
            out[y, run] = ca * (1 - t) + cb * t
    mm = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 1.5)[..., None]
    out = out * (1 - mm) + cv2.GaussianBlur(out, (0, 0), 1.0, sigmaY=3.0) * mm

    # wall above the car: refill from clean wall, coarse to fine, so even the
    # middle of the hole gets the wall's own gradient
    yy, xx = np.mgrid[0:h, 0:w]
    near = cv2.dilate(m.astype(np.uint8), np.ones((25, 25), np.uint8)) > 0
    U = (m | (near & (r < 170))) & (yy < CAR_TOP) & (xx > 730) & (xx < 1120)
    valid = ((~near) & (r > 150) & (g < 80) & (b < 80)).astype(np.float32)
    fill = None
    for sg in (120, 50, 20):
        num = cv2.GaussianBlur(o * valid[..., None], (0, 0), sg)
        den = cv2.GaussianBlur(valid, (0, 0), sg)[..., None]
        f = num / np.maximum(den, 1e-5)
        fill = f if fill is None else fill * (1 - np.clip(den / 0.25, 0, 1)) \
            + f * np.clip(den / 0.25, 0, 1)
    uu = cv2.GaussianBlur(U.astype(np.float32), (0, 0), 2)[..., None]
    out = out * (1 - uu) + fill * uu
    out += rng.normal(0, 2.0, out.shape) * np.maximum(uu, mm)
    return np.clip(out, 0, 255)


img = clean_plate(cv2.imread(REF))
cv2.imwrite(PLATE, img.astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 95])

# ---- him ---------------------------------------------------------------------
src = cv2.imread(SRC)
a, col = key_white(src)
rows = np.nonzero(a.max(1) > 0.5)[0]
cols = np.nonzero(a.max(0) > 0.5)[0]
top, bot = rows[0], rows[-1]
# the resting elbow: the subject's rightmost point at shoulder height, and
# the top of the forearm just inside it
band = a[top + int(0.12 * (bot - top)):top + int(0.32 * (bot - top))] > 0.5
ex = int(np.nonzero(band.any(0))[0][-1])
ey = int(np.nonzero(a[:, ex - 25] > 0.5)[0][0])
s = (SOLE_Y - ELBOW_AT[1]) / float(bot - ey)
a_s = np.clip(cv2.resize(a, None, fx=s, fy=s, interpolation=cv2.INTER_AREA), 0, 1)
c_s = cv2.resize(grade(col, a), None, fx=s, fy=s, interpolation=cv2.INTER_AREA)
x0 = int(round(ELBOW_AT[0] - ex * s))
y0 = int(round(SOLE_Y - bot * s))
# the feet, for the contact shadow
feet = np.nonzero(a[bot - 40:bot].max(0) > 0.5)[0]
CX = int(round(x0 + (feet[0] + feet[-1]) / 2.0 * s))

# wall shadow: thrown up-left by a key light low on the right, cut off where
# the wall ends at the floor
sh = cv2.GaussianBlur(a_s, (0, 0), 16)
shadow = np.zeros((H, W), np.float32)
hh, ww = sh.shape
sx0, sy0 = x0 - 70, y0 - 18
ys0, xs0 = max(0, sy0), max(0, sx0)
ys1, xs1 = min(H, sy0 + hh), min(W, sx0 + ww)
shadow[ys0:ys1, xs0:xs1] = sh[ys0 - sy0:ys1 - sy0, xs0 - sx0:xs1 - sx0]
shadow[SOLE_Y - 150:] = 0          # the wall ends behind the car
img *= (1 - 0.22 * shadow)[..., None]

# contact shadow under the shoes
contact = np.zeros((H, W), np.float32)
cv2.ellipse(contact, (CX, SOLE_Y + 2), (int(120 * s / 0.43), 14), 0, 0, 360, 1.0, -1)
contact = cv2.GaussianBlur(contact, (0, 0), 10)
img *= (1 - 0.55 * contact)[..., None]

# the subject
blend(img, c_s, a_s, x0, y0)

# ---- finish --------------------------------------------------------------------
img += rng.normal(0, 1.6, img.shape)                     # match the plate's grain
cv2.imwrite(OUT, np.clip(img, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, 92])
print("wrote", OUT, "subject box", [x0, y0, a_s.shape[1], a_s.shape[0]])
