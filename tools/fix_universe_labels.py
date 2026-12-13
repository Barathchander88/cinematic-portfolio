# SUPERSEDED as a pipeline step by tools/retile_universe.py, which re-faces
# every tile with an official logo. Kept as the library it imports from
# (tracking helpers, remove_mark). Running it writes the older caption-only fix.
#
# Repairs the tile captions the video model misspelled or mislabelled in
# assets_src/universe_src.mp4 (e.g. the Python logo captioned "Zapier").
#
# Each wrong tile is tracked through all frames (Lucas-Kanade points on the
# tile, a RANSAC similarity transform per step, chained from frame 1), its
# caption pixels are inpainted away, and the correct name - or nothing, where
# the logo has no unambiguous name - is set in its place at the tracked scale.
#
#   $VENV/bin/python tools/fix_universe_labels.py [--debug]
#
# Writes assets_src/universe_fixed.mp4; tools/build_universe.py prefers that
# file over the raw clip when it exists.

import os
import subprocess
import sys
import tempfile

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets_src", "universe_src.mp4")
OUT = os.path.join(ROOT, "assets_src", "universe_fixed.mp4")
FONT = "/System/Library/Fonts/SFNS.ttf"

# the generator's corner sparkle: a fixed, semi-transparent white star
MARK = (1128, 568, 1192, 632)          # x0, y0, x1, y1 around it
MARK_LEARN = range(0, 150)             # frames where it sits on plain floor

# frame-1 coordinates: tile box, caption box, replacement text (None = erase)
TARGETS = {
    "arrow":  dict(tile=(85, 392, 213, 520),  label=(110, 480, 188, 507), text=None),
    "python": dict(tile=(210, 390, 300, 490), label=(228, 459, 276, 480), text="Python",
                   drift=-5),   # chained track sinks ~5px by the last frame
    "python2": dict(tile=(220, 275, 300, 360), label=(241, 334, 281, 350), text="Python"),
    "gemini": dict(tile=(379, 188, 449, 258), label=(392, 235, 436, 252), text="Gemini"),
    "node":   dict(tile=(406, 317, 473, 387), label=(420, 364, 461, 382), text="Node.js"),
    "react1": dict(tile=(403, 403, 470, 477), label=(415, 453, 453, 470), text="React"),
    "cube":   dict(tile=(995, 283, 1075, 360), label=(1010, 337, 1051, 355), text=None),
    "react2": dict(tile=(951, 417, 1041, 510), label=(962, 481, 1030, 503), text="React"),
}


def load_frames(path):
    cap = cv2.VideoCapture(path)
    frames = []
    while True:
        ok, f = cap.read()
        if not ok:
            break
        frames.append(f)
    return frames


def ribbon_mask(f):
    """Saturated warm pixels: the light ribbon and its sparks."""
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
    m = ((hsv[..., 1] > 110) & (hsv[..., 2] > 90) &
         ((hsv[..., 0] < 20) | (hsv[..., 0] > 165))).astype(np.uint8)
    return cv2.dilate(m, np.ones((7, 7), np.uint8))


def apply(M, pts):
    pts = np.asarray(pts, np.float64)
    return pts @ M[:, :2].T + M[:, 2]


def compose(A, B):
    """A after B, both 2x3."""
    A3 = np.vstack([A, [0, 0, 1]])
    B3 = np.vstack([B, [0, 0, 1]])
    return (A3 @ B3)[:2]


def box_corners(b):
    x0, y0, x1, y1 = b
    return np.array([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], np.float64)


def track(frames, tgt):
    """Returns per-frame 2x3 transforms mapping frame-1 coords to frame t."""
    grays = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY) for f in frames]
    H, W = grays[0].shape
    Ms = [np.array([[1, 0, 0], [0, 1, 0]], np.float64)]
    tile = box_corners(tgt["tile"])
    lab = box_corners(tgt["label"])
    for t in range(len(frames) - 1):
        M = Ms[-1]
        poly = apply(M, tile).astype(np.int32)
        mask = np.zeros((H, W), np.uint8)
        cv2.fillConvexPoly(mask, poly, 255)
        # keep the caption itself out: it is the part the model morphs
        cv2.fillConvexPoly(mask, apply(M, lab).astype(np.int32), 0)
        mask[ribbon_mask(frames[t]) > 0] = 0
        mask[ribbon_mask(frames[t + 1]) > 0] = 0
        p0 = cv2.goodFeaturesToTrack(grays[t], 120, 0.005, 3, mask=mask, blockSize=5)
        step = None
        if p0 is not None and len(p0) >= 6:
            p1, st, _ = cv2.calcOpticalFlowPyrLK(grays[t], grays[t + 1], p0, None,
                                                 winSize=(15, 15), maxLevel=3)
            p0b, st2, _ = cv2.calcOpticalFlowPyrLK(grays[t + 1], grays[t], p1, None,
                                                   winSize=(15, 15), maxLevel=3)
            fb = np.linalg.norm((p0 - p0b).reshape(-1, 2), axis=1)
            good = (st.ravel() == 1) & (st2.ravel() == 1) & (fb < 0.6)
            if good.sum() >= 6:
                step, inl = cv2.estimateAffinePartial2D(
                    p0[good], p1[good], method=cv2.RANSAC, ransacReprojThreshold=1.0)
        if step is None:
            # lost (left the frame or fully occluded): carry the last motion
            step = Ms[-1] if len(Ms) < 2 else compose(Ms[-1], np.linalg.inv(
                np.vstack([Ms[-2], [0, 0, 1]]))[:2])
        Ms.append(compose(step, M))
    return Ms


def smooth(Ms, sigma=2.0):
    """Temporal Gaussian over the transform parameters to kill jitter."""
    A = np.array([m.ravel() for m in Ms])
    r = int(3 * sigma)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    P = np.pad(A, ((r, r), (0, 0)), mode="edge")
    S = np.stack([np.convolve(P[:, j], k, mode="valid") for j in range(A.shape[1])], 1)
    return [s.reshape(2, 3) for s in S]


def caption_mask(f, quad):
    """Light, unsaturated pixels inside the caption quad (the old letters)."""
    H, W = f.shape[:2]
    region = np.zeros((H, W), np.uint8)
    cv2.fillConvexPoly(region, quad.astype(np.int32), 255)
    if region.sum() == 0:
        return region
    hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
    v = hsv[..., 2].astype(np.float32)
    bg = np.median(v[region > 0])
    m = ((v > bg + 18) & (hsv[..., 1] < 90) & (region > 0)).astype(np.uint8) * 255
    m = cv2.dilate(m, np.ones((3, 3), np.uint8), iterations=2)
    return m


def remove_mark(frames):
    """Un-blends the corner sparkle. Its alpha is learned where it sits on
    plain dark floor (background there recovered by inpainting), then every
    frame is solved for the background: B = (O - a*255) / (1 - a)."""
    x0, y0, x1, y1 = MARK
    crops = np.stack([frames[t][y0:y1, x0:x1].astype(np.float32) for t in MARK_LEARN])
    med = np.median(crops, 0)
    g = cv2.cvtColor(med.astype(np.uint8), cv2.COLOR_BGR2GRAY)
    star = (g > np.percentile(g, 30) + 25).astype(np.uint8)
    n, lab, stats, _ = cv2.connectedComponentsWithStats(star)
    star = (lab == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)
    hole = cv2.dilate(star, np.ones((5, 5), np.uint8), iterations=2) * 255
    alphas = []
    for c in crops:
        cu = c.astype(np.uint8)
        bg = cv2.inpaint(cu, hole, 6, cv2.INPAINT_TELEA).astype(np.float32)
        a = ((c - bg) / np.maximum(255 - bg, 1)).mean(2)
        alphas.append(a)
    a = np.clip(np.median(alphas, 0), 0, 0.85)
    a[cv2.dilate(star, np.ones((3, 3), np.uint8), iterations=2) == 0] = 0
    a = a[..., None]
    print("  mark alpha peak %.2f over %d px" % (a.max(), int(star.sum())))
    out = []
    for f in frames:
        f = f.copy()
        o = f[y0:y1, x0:x1].astype(np.float32)
        b = np.clip((o - a * 255) / (1 - a), 0, 255).astype(np.uint8)
        f[y0:y1, x0:x1] = b
        out.append(f)
    return out


def draw_caption(f, M, tgt, font_cache):
    x0, y0, x1, y1 = tgt["label"]
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    s = np.sqrt(abs(np.linalg.det(M[:, :2])))
    ang = np.degrees(np.arctan2(M[1, 0], M[0, 0]))
    (ccx, ccy), = apply(M, [[cx, cy]])
    # cap height of the original captions is ~42% of the caption box height
    px = max(6, int(round((y1 - y0) * 0.62 * s * 4)))      # 4x supersampled
    if px not in font_cache:
        fnt = ImageFont.truetype(FONT, px)
        fnt.set_variation_by_name("Semibold")     # matches the generator's captions
        font_cache[px] = fnt
    font = font_cache[px]
    text = tgt["text"]
    tmp = Image.new("L", (px * len(text) + 40, px * 2), 0)
    d = ImageDraw.Draw(tmp)
    d.text((20, px // 2), text, font=font, fill=255)
    bb = tmp.getbbox()
    if bb is None:
        return f
    glyph = np.array(tmp.crop(bb))
    gh, gw = glyph.shape
    glyph = cv2.resize(glyph, (max(1, gw // 4), max(1, gh // 4)), interpolation=cv2.INTER_AREA)
    glyph = cv2.GaussianBlur(glyph, (0, 0), 0.45 + 0.15 * s)
    gh, gw = glyph.shape
    R = cv2.getRotationMatrix2D((gw / 2, gh / 2), -ang, 1.0)
    R[0, 2] += ccx - gw / 2
    R[1, 2] += ccy - gh / 2
    H, W = f.shape[:2]
    a = cv2.warpAffine(glyph, R, (W, H), flags=cv2.INTER_LINEAR).astype(np.float32) / 255
    col = np.array([228, 228, 232], np.float32)          # BGR, matches the others
    out = f.astype(np.float32)
    a = a[..., None] * 0.92
    out = out * (1 - a) + col * a
    return np.clip(out, 0, 255).astype(np.uint8)


def main():
    debug = "--debug" in sys.argv
    frames = load_frames(SRC)
    print("frames", len(frames))
    frames = remove_mark(frames)
    tracks = {}
    for k, tgt in TARGETS.items():
        tracks[k] = smooth(track(frames, tgt))
        end = apply(tracks[k][-1], box_corners(tgt["label"]))
        print("  tracked %-7s -> last caption at %s" % (k, end.mean(0).round(1)))

    font_cache = {}
    H, W = frames[0].shape[:2]
    out_frames = []
    for t, f in enumerate(frames):
        g = f.copy()
        for k, tgt in TARGETS.items():
            M = tracks[k][t]
            dy = tgt.get("drift", 0) * t / (len(frames) - 1)
            M = compose(M, np.array([[1, 0, 0], [0, 1, dy]], np.float64))
            x0, y0, x1, y1 = tgt["label"]
            pad = 2
            quad = apply(M, box_corners((x0 - pad, y0 - pad, x1 + pad, y1 + pad)))
            if quad[:, 0].max() < 0 or quad[:, 0].min() > W or quad[:, 1].max() < 0 or quad[:, 1].min() > H:
                continue
            m = caption_mask(g, quad)
            if m.any():
                g = cv2.inpaint(g, m, 4, cv2.INPAINT_TELEA)
            if tgt["text"]:
                g = draw_caption(g, M, tgt, font_cache)
            if debug:
                cv2.polylines(g, [apply(M, box_corners(tgt["tile"])).astype(np.int32)], True, (0, 255, 0), 1)
                cv2.polylines(g, [quad.astype(np.int32)], True, (0, 0, 255), 1)
        out_frames.append(g)

    with tempfile.TemporaryDirectory() as td:
        for i, g in enumerate(out_frames):
            cv2.imwrite(os.path.join(td, "%03d.png" % i), g)
        dst = OUT if not debug else OUT.replace(".mp4", "_debug.mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "24",
                        "-i", os.path.join(td, "%03d.png"),
                        # lossless: the only lossy encode is the final one
                        "-c:v", "libx264", "-preset", "veryslow", "-qp", "0",
                        "-pix_fmt", "yuv444p", dst], check=True)
    print("wrote", dst)


if __name__ == "__main__":
    main()
