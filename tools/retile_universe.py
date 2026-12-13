# Re-faces every floating tile in scene two's generated film with a crisp,
# official brand logo and a clean caption, at 1080p.
#
#   assets_src/universe_src.mp4          the generated clip (1280x720)
#   assets_src/tool_logos/color/*.svg    full-colour logos (svgl.app)
#   assets_src/tool_logos/svg/*.svg      single-colour logos (Simple Icons)
#
# Steps:
#   1. remove the generator's corner sparkle (fix_universe_labels.remove_mark)
#   2. track each tile through the clip (LK + RANSAC similarity, chained)
#   3. per tile, a stabilised temporal median gives its steady look; the
#      icon/caption area of that median is inpainted into a clean glass face
#   4. the clip is super-resolved to 1920x1080 by Real-ESRGAN (cached)
#   5. per frame, each tile's face is replaced by the clean face (relit to
#      the frame) carrying the new logo + caption, then anything warm and
#      brighter than the steady tile (the light ribbon, sparks) is laid back
#      on top so the ribbon still passes in front of the tiles
#
#   $VENV/bin/python tools/retile_universe.py [--debug]
#
# Writes assets_src/universe_fixed.mp4 (lossless, 1080p), which
# tools/build_universe.py picks up.

import io
import os
import re
import subprocess
import sys

import cv2
import numpy as np
import resvg_py
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fix_universe_labels import (apply, box_corners, compose, load_frames,  # noqa: E402
                                 remove_mark, ribbon_mask, smooth)
from floor_clean import clean_floor  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets_src", "universe_src.mp4")
OUT = os.path.join(ROOT, "assets_src", "universe_fixed.mp4")
COLOR = os.path.join(ROOT, "assets_src", "tool_logos", "color")
MONO = os.path.join(ROOT, "assets_src", "tool_logos", "svg")
FONT = "/System/Library/Fonts/SFNS.ttf"

W, H = 1280, 720
OW, OH = 1920, 1080
UP = OW / W

# logo sources: ("color", file) or ("mono", slug, fill hex)
LOGOS = {
    "Claude":       ("color", "claude-ai-icon"),
    "ChatGPT":      ("color", "openai_dark"),
    "Gemini":       ("color", "gemini"),
    "Hugging Face": ("color", "hugging_face"),
    "Node.js":      ("color", "nodejs"),
    "Python":       ("color", "python"),
    "React":        ("color", "react_dark"),
    "LangChain":    ("color", "langchain-logo"),
    "Cursor":       ("color", "cursor_dark"),
    "n8n":          ("color", "n8n"),
    "Supabase":     ("color", "supabase"),
    "MCP":          ("color", "model-context-protocol-dark"),
    "MongoDB":      ("color", "mongodb-icon-dark"),
    "Vercel":       ("color", "vercel_dark"),
    "PostgreSQL":   ("color", "postgresql"),
    "Make":         ("mono", "make", "A64BFF"),
    "AWS":          ("color", "aws_dark"),
    "LangGraph":    ("mono", "langgraph", "F2F2F2"),
    "CrewAI":       ("mono", "crewai", "FF5A50"),
}

# frame-1 tile boxes (outer edge, 1280x720 space) -> what the tile shows now.
# Duplicates the generator made (three React, two Python, two Supabase) and
# its unidentifiable marks become other tools from the stack.
TILES = [
    ((118, 125, 235, 248), "Claude"),
    ((261, 151, 343, 240), "ChatGPT"),
    ((379, 188, 449, 258), "Gemini"),
    ((220, 275, 300, 360), "PostgreSQL"),
    ((322, 268, 403, 350), "Hugging Face"),
    ((406, 317, 473, 387), "Node.js"),
    ((85, 392, 213, 520), "MCP"),
    ((210, 390, 300, 490), "Python"),
    ((325, 409, 405, 492), "Make"),
    ((403, 403, 470, 477), "React"),
    ((838, 200, 903, 276), "LangChain"),
    ((951, 150, 1033, 240), "AWS"),
    ((1063, 202, 1168, 300), "LangGraph"),
    ((995, 283, 1075, 360), "Cursor"),
    ((820, 327, 886, 398), "Vercel"),
    ((887, 305, 966, 390), "n8n"),
    ((845, 413, 914, 491), "CrewAI"),
    ((951, 417, 1041, 510), "MongoDB"),
    ((1068, 399, 1207, 535), "Supabase"),
]

# layout inside a tile, as fractions of its width/height (from the clip)
ICON_CY, ICON_W, ICON_H = 0.42, 0.46, 0.40
LABEL_CY, LABEL_PX = 0.81, 0.125            # font px as a fraction of width
FACE_INSET, FACE_RADIUS = 0.07, 0.13
K = 2                                        # canonical analysis scale


# ---------------------------------------------------------------- logos ----

def render_logo(name, px):
    src = LOGOS[name]
    if src[0] == "color":
        svg = open(os.path.join(COLOR, src[1] + ".svg"), encoding="utf-8").read()
    else:
        svg = open(os.path.join(MONO, src[1] + ".svg"), encoding="utf-8").read()
        svg = re.sub(r"<svg ", '<svg fill="#%s" ' % src[2], svg, count=1)
    # drop fixed em sizes so the viewBox drives the aspect
    svg = re.sub(r'\swidth="[^"]*"', "", svg, count=1)
    svg = re.sub(r'\sheight="[^"]*"', "", svg, count=1)
    png = resvg_py.svg_to_bytes(svg_string=svg, width=px)
    im = Image.open(io.BytesIO(bytes(png))).convert("RGBA")
    bb = im.getbbox()
    return im.crop(bb) if bb else im


def face_art(box, name, k):
    """RGBA art for one tile face in canonical space (frame-1 tile px * k):
    logo + caption, with a faint glow under the logo."""
    x0, y0, x1, y1 = box
    tw, th = (x1 - x0) * k, (y1 - y0) * k
    art = Image.new("RGBA", (int(tw), int(th)), (0, 0, 0, 0))

    logo = render_logo(name, 1024)
    lw, lh = logo.size
    sc = min(ICON_W * tw / lw, ICON_H * th / lh)
    logo = logo.resize((max(1, int(lw * sc)), max(1, int(lh * sc))), Image.LANCZOS)
    lx = int(tw / 2 - logo.size[0] / 2)
    ly = int(ICON_CY * th - logo.size[1] / 2)

    a = np.array(logo)[..., 3].astype(np.float32)
    glow = np.zeros((int(th), int(tw)), np.float32)
    glow[ly:ly + a.shape[0], lx:lx + a.shape[1]] = a
    glow = cv2.GaussianBlur(glow, (0, 0), 0.06 * tw) * 0.22
    rgb = np.array(logo)[..., :3].reshape(-1, 3)
    al = a.reshape(-1)
    tint = (rgb * al[:, None]).sum(0) / max(al.sum(), 1)
    g = np.zeros((int(th), int(tw), 4), np.uint8)
    g[..., :3] = tint.astype(np.uint8)
    g[..., 3] = np.clip(glow, 0, 255).astype(np.uint8)
    art = Image.alpha_composite(art, Image.fromarray(g, "RGBA"))
    art.alpha_composite(logo, (lx, ly))

    font = ImageFont.truetype(FONT, int(round(LABEL_PX * tw)))
    font.set_variation_by_name("Semibold")
    d = ImageDraw.Draw(art)
    tl = d.textlength(name, font=font)
    while tl > 0.84 * tw:                     # long names shrink to fit
        font = ImageFont.truetype(FONT, int(font.size * 0.92))
        font.set_variation_by_name("Semibold")
        tl = d.textlength(name, font=font)
    asc, desc = font.getmetrics()
    d.text((tw / 2 - tl / 2, LABEL_CY * th - asc * 0.62), name, font=font,
           fill=(236, 236, 240, 240))
    return np.array(art).astype(np.float32) / 255


def face_mask(box, k):
    x0, y0, x1, y1 = box
    tw, th = int((x1 - x0) * k), int((y1 - y0) * k)
    m = Image.new("L", (tw, th), 0)
    i = FACE_INSET * tw
    ImageDraw.Draw(m).rounded_rectangle((i, i, tw - i, th - i), FACE_RADIUS * tw, fill=255)
    m = np.array(m).astype(np.float32) / 255
    return cv2.GaussianBlur(m, (0, 0), 0.018 * tw)


# ------------------------------------------------------- per-tile model ----

def canon_matrix(M, box, k, up=1.0):
    """2x3 mapping canonical px (frame-1 tile * k) -> frame px (* up)."""
    x0, y0 = box[0], box[1]
    C = np.array([[1 / k, 0, x0], [0, 1 / k, y0]], np.float64)
    A = compose(M, C)
    return A * up


def steady_tile(frames, Ms, box):
    """Temporal median of the stabilised tile, plus a clean (content-free)
    face made by inpainting its icon/caption area."""
    x0, y0, x1, y1 = box
    tw, th = int((x1 - x0) * K), int((y1 - y0) * K)
    stack, valid = [], []
    for f, M in zip(frames, Ms):
        A = canon_matrix(M, box, K)
        Ai = cv2.invertAffineTransform(A)
        p = cv2.warpAffine(f, Ai, (tw, th), flags=cv2.INTER_LINEAR,
                           borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0))
        v = cv2.warpAffine(np.full(f.shape[:2], 255, np.uint8), Ai, (tw, th),
                           flags=cv2.INTER_NEAREST, borderValue=0)
        stack.append(p)
        valid.append(v > 0)
    S = np.stack(stack).astype(np.float32)
    V = np.stack(valid)
    S[~V] = np.nan
    med = np.nanmedian(S, 0)
    med = np.nan_to_num(med, nan=float(np.nanmedian(med))).astype(np.uint8)

    # content = whatever stands off the smooth glass: icon and caption
    g = cv2.cvtColor(med, cv2.COLOR_BGR2GRAY).astype(np.float32)
    hsv = cv2.cvtColor(med, cv2.COLOR_BGR2HSV)
    base = cv2.medianBlur(med, 2 * (tw // 6) + 1)
    bg = cv2.cvtColor(base, cv2.COLOR_BGR2GRAY).astype(np.float32)
    content = ((np.abs(g - bg) > 9) | (hsv[..., 1] > 70)).astype(np.uint8)
    inner = np.zeros_like(content)
    i = int(0.11 * tw)
    inner[i:th - i, i:tw - i] = 1
    content = cv2.dilate(content * inner, np.ones((5, 5), np.uint8), iterations=2)
    clean = cv2.inpaint(med, content * 255, 7, cv2.INPAINT_TELEA)
    clean = cv2.GaussianBlur(clean, (0, 0), 1.2)
    return med, clean, content


# ------------------------------------------------------------ tracking ----

def _lk_step(g0, g1, M, tgt, rib0, rib1):
    """Frame-to-frame similarity of one tile from LK points (None if lost)."""
    Hh, Ww = g0.shape
    mask = np.zeros((Hh, Ww), np.uint8)
    cv2.fillConvexPoly(mask, apply(M, box_corners(tgt["tile"])).astype(np.int32), 255)
    cv2.fillConvexPoly(mask, apply(M, box_corners(tgt["label"])).astype(np.int32), 0)
    mask[(rib0 > 0) | (rib1 > 0)] = 0
    p0 = cv2.goodFeaturesToTrack(g0, 120, 0.005, 3, mask=mask, blockSize=5)
    if p0 is None or len(p0) < 6:
        return None
    p1, st, _ = cv2.calcOpticalFlowPyrLK(g0, g1, p0, None, winSize=(15, 15), maxLevel=3)
    pb, st2, _ = cv2.calcOpticalFlowPyrLK(g1, g0, p1, None, winSize=(15, 15), maxLevel=3)
    fb = np.linalg.norm((p0 - pb).reshape(-1, 2), axis=1)
    good = (st.ravel() == 1) & (st2.ravel() == 1) & (fb < 0.6)
    if good.sum() < 6:
        return None
    step, _ = cv2.estimateAffinePartial2D(p0[good], p1[good], method=cv2.RANSAC,
                                          ransacReprojThreshold=1.0)
    return step


def _sane(step, max_rot=1.2, max_scale=0.025, max_shift=14):
    if step is None:
        return False
    s = np.sqrt(abs(np.linalg.det(step[:, :2])))
    rot = abs(np.degrees(np.arctan2(step[1, 0], step[0, 0])))
    return abs(s - 1) < max_scale and rot < max_rot and np.abs(step[:, 2]).max() < max_shift * 4


def track_locked(frames, grays, tgt):
    """Per-frame 2x3 transforms (frame-1 coords -> frame t) for one tile.

    A frame-to-frame LK step predicts the pose; ECC then re-registers the
    tile's frame-1 appearance against the current frame, so error never
    accumulates and the ribbon crossing (masked out) can't drag it off.
    Once a tile has left the frame it coasts on its last sane velocity."""
    x0, y0, x1, y1 = tgt["tile"]
    m = 4
    up = 2.0                                     # register at 2x for sub-pixel
    tx0, ty0 = x0 - m, y0 - m
    tw, th = int((x1 - x0 + 2 * m) * up), int((y1 - y0 + 2 * m) * up)
    Toff = np.array([[1 / up, 0, tx0], [0, 1 / up, ty0]], np.float64)
    templ = cv2.warpAffine(grays[0].astype(np.float32), cv2.invertAffineTransform(Toff),
                           (tw, th), flags=cv2.INTER_LINEAR)
    tmask = np.full((th, tw), 255, np.uint8)
    lab = (np.array(tgt["label"]) - [tx0, ty0, tx0, ty0]) * up
    tmask[int(lab[1]):, :] = 0                   # the morphing caption strip
    templ = cv2.GaussianBlur(templ, (0, 0), 1.0)

    Hh, Ww = grays[0].shape
    ribs = [ribbon_mask(f) for f in frames]
    Ms = [np.array([[1, 0, 0], [0, 1, 0]], np.float64)]
    vel = np.array([[1, 0, 0], [0, 1, 0]], np.float64)
    crit = (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 60, 1e-5)
    for t in range(1, len(frames)):
        M = Ms[-1]
        step = _lk_step(grays[t - 1], grays[t], M, tgt, ribs[t - 1], ribs[t])
        if not _sane(step):
            step = vel
        pred = compose(step, M)

        c = apply(pred, [[(x0 + x1) / 2, (y0 + y1) / 2]])[0]
        half = (x1 - x0) * np.sqrt(abs(np.linalg.det(pred[:, :2]))) * 0.5
        onscreen = (-0.2 * half < c[0] < Ww + 0.2 * half) and (-0.2 * half < c[1] < Hh + 0.2 * half)
        new = pred
        if onscreen:
            W0 = compose(pred, Toff).astype(np.float32)
            img = cv2.GaussianBlur(grays[t].astype(np.float32), (0, 0), 1.0)
            # ECC's inputMask is in template space: drop ribbon pixels there
            rib_t = cv2.warpAffine(ribs[t], W0, (tw, th),
                                   flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP)
            inb = cv2.warpAffine(np.full((Hh, Ww), 255, np.uint8), W0, (tw, th),
                                 flags=cv2.INTER_NEAREST | cv2.WARP_INVERSE_MAP)
            em = ((tmask > 0) & (rib_t == 0) & (inb > 0)).astype(np.uint8) * 255
            if em.sum() / 255 > 0.25 * tw * th:
                try:
                    cc, Wr = cv2.findTransformECC(templ, img, W0.copy(), cv2.MOTION_AFFINE,
                                                  crit, em, 3)
                    cand = compose(Wr.astype(np.float64), cv2.invertAffineTransform(Toff))
                    d = apply(cand, [[(x0 + x1) / 2, (y0 + y1) / 2]])[0] - c
                    sr = np.sqrt(abs(np.linalg.det(cand[:, :2]))) / \
                        np.sqrt(abs(np.linalg.det(pred[:, :2])))
                    if cc > 0.55 and np.hypot(*d) < 5 and abs(sr - 1) < 0.04:
                        new = cand
                except cv2.error:
                    pass
        stp = compose(new, cv2.invertAffineTransform(M))
        if _sane(stp):
            vel = 0.7 * vel + 0.3 * stp
        Ms.append(new)
    return Ms


# ------------------------------------------------------------- render ----

SR_CACHE = os.path.join(ROOT, "assets_src", "_cache", "universe_sr")


def upscale_stream(frames, fast=False):
    """Real-ESRGAN super-resolution to 1920x1080 (tools/upscale.py), cached
    per frame in assets_src/_cache/universe_sr/ since it is the slow step.
    fast=True (--fast) uses Lanczos + a gentle unsharp instead: minutes rather
    than ~45 min of GPU, a little softer. Never mixed within one film."""
    if fast:
        for f in frames:
            up = cv2.resize(f, (OW, OH), interpolation=cv2.INTER_LANCZOS4)
            soft = cv2.GaussianBlur(up, (0, 0), 1.2)
            yield cv2.addWeighted(up, 1.6, soft, -0.6, 0)
        return
    import upscale
    os.makedirs(SR_CACHE, exist_ok=True)
    for i, f in enumerate(frames):
        p = os.path.join(SR_CACHE, "%03d.png" % i)
        if os.path.exists(p):
            yield cv2.imread(p)
            continue
        up = upscale.upscale(f, size=(OW, OH))
        cv2.imwrite(p, up)
        yield up


def ribbon_light(frame_up, steady_lit, valid, content):
    """The ribbon and sparks are emitted light passing in front of a tile.
    Subtracting the tile's (relit) steady look - old logo and caption
    included - from the frame leaves just that light, which is then added
    over the new face. Both are blurred first: the steady look is an average
    and softer than the sharpened frame, and fine text edges must not read
    as light. Over the old logo/caption only ribbon-coloured light counts."""
    f = cv2.GaussianBlur(frame_up.astype(np.float32), (0, 0), 1.6)
    st = cv2.GaussianBlur(steady_lit, (0, 0), 1.6)
    res = np.clip(f - st, 0, 255)
    hsv = cv2.cvtColor(frame_up, cv2.COLOR_BGR2HSV)
    warm = (((hsv[..., 0] < 22) | (hsv[..., 0] > 160)) & (hsv[..., 1] > 90) &
            (hsv[..., 2] > 70)).astype(np.uint8)
    near = cv2.dilate(warm, np.ones((11, 11), np.uint8)).astype(np.float32)
    near = cv2.GaussianBlur(near, (0, 0), 2.0)
    mag = res.max(2)
    strength = np.clip((mag - 14) / 30, 0, 1)
    # residual colour: the ribbon's light is red-orange (B well below R)
    warm_res = np.clip((res[..., 2] - res[..., 0]) / (res[..., 2] + 1) * 2.5 - 0.5, 0, 1)
    old = np.clip(cv2.GaussianBlur(content, (0, 0), 3) * 1.6, 0, 1)
    m = (near * strength * valid)[..., None]
    light = res * m
    # over the old logo the ribbon partly *hides* it, so the residual carries
    # the old shape in negative: there, keep only a soft, warm glow
    soft = cv2.GaussianBlur(light, (0, 0), 5.0)
    soft_w = cv2.GaussianBlur(warm_res * near * strength, (0, 0), 5.0)[..., None]
    soft = soft * np.clip(soft_w * 1.5, 0, 1)
    return light * (1 - old[..., None]) + soft * old[..., None]


def main():
    debug = "--debug" in sys.argv
    frames = remove_mark(load_frames(SRC))
    n = len(frames)
    print("frames", n)
    grays = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY) for f in frames]

    tiles = []
    for box, name in TILES:
        x0, y0, x1, y1 = box
        # the caption strip is what the generator morphs: keep it out of tracking
        tgt = dict(tile=box, label=(x0, y0 + 0.70 * (y1 - y0), x1, y1))
        Ms = smooth(track_locked(frames, grays, tgt))
        med, clean, content = steady_tile(frames, Ms, box)
        kk = 6                                    # art resolution
        art = face_art(box, name, kk)
        fm = face_mask(box, kk)
        tiles.append(dict(box=box, name=name, Ms=Ms, med=med, clean=clean,
                          content=content.astype(np.float32),
                          art=art, fm=fm, kk=kk))
        print("  %-12s tracked; last centre %s" %
              (name, apply(Ms[-1], [[(x0 + x1) / 2, (y0 + y1) / 2]]).round(0)[0]))

    out_path = OUT if not debug else OUT.replace(".mp4", "_debug.mp4")
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo",
                            "-pix_fmt", "bgr24", "-s", "%dx%d" % (OW, OH), "-r", "24",
                            "-i", "-", "-c:v", "libx264", "-preset", "veryslow",
                            "-qp", "0", "-pix_fmt", "yuv444p", out_path],
                           stdin=subprocess.PIPE)

    for t, up in enumerate(upscale_stream(frames, fast="--fast" in sys.argv)):
        f720 = frames[t]
        out = up.astype(np.float32)
        for T in tiles:
            box, M = T["box"], T["Ms"][t]
            x0, y0, x1, y1 = box
            corners = apply(M, box_corners(box)) * UP
            if (corners[:, 0].max() < 0 or corners[:, 0].min() > OW or
                    corners[:, 1].max() < 0 or corners[:, 1].min() > OH):
                continue
            # bounding region in the output frame
            bx0 = int(max(0, np.floor(corners[:, 0].min()) - 4))
            by0 = int(max(0, np.floor(corners[:, 1].min()) - 4))
            bx1 = int(min(OW, np.ceil(corners[:, 0].max()) + 4))
            by1 = int(min(OH, np.ceil(corners[:, 1].max()) + 4))
            if bx1 - bx0 < 4 or by1 - by0 < 4:
                continue
            rw, rh = bx1 - bx0, by1 - by0
            shift = np.array([[1, 0, -bx0], [0, 1, -by0]], np.float64)

            # steady look and clean face, warped into the output region
            A_k = compose(np.vstack([shift, [0, 0, 1]])[:2], canon_matrix(M, box, K, UP))
            steady = cv2.warpAffine(T["med"], A_k, (rw, rh), flags=cv2.INTER_LINEAR,
                                    borderMode=cv2.BORDER_REPLICATE)
            clean = cv2.warpAffine(T["clean"], A_k, (rw, rh), flags=cv2.INTER_LINEAR,
                                   borderMode=cv2.BORDER_REPLICATE).astype(np.float32)

            # art + face mask: pre-shrink to roughly the output scale, then warp
            s_out = np.sqrt(abs(np.linalg.det(M[:, :2]))) * UP
            kk = T["kk"]
            f = s_out / kk
            art, fm = T["art"], T["fm"]
            aw = max(2, int(round(art.shape[1] * f)))
            ah = max(2, int(round(art.shape[0] * f)))
            art_s = cv2.resize(art, (aw, ah), interpolation=cv2.INTER_AREA)
            fm_s = cv2.resize(fm, (aw, ah), interpolation=cv2.INTER_AREA)
            A_s = compose(np.vstack([shift, [0, 0, 1]])[:2],
                          canon_matrix(M, box, kk * f, UP))
            art_w = cv2.warpAffine(art_s, A_s, (rw, rh), flags=cv2.INTER_LINEAR,
                                   borderValue=(0, 0, 0, 0))
            fm_w = cv2.warpAffine(fm_s, A_s, (rw, rh), flags=cv2.INTER_LINEAR,
                                  borderValue=0)[..., None]

            region = out[by0:by1, bx0:bx1]
            orig = up[by0:by1, bx0:bx1]

            content = cv2.warpAffine(T["content"], A_k, (rw, rh), flags=cv2.INTER_LINEAR,
                                     borderValue=0)
            # relight the clean face to this frame: compare the plain glass
            # (no old logo, no ribbon) between this frame and the steady look
            hsv_o = cv2.cvtColor(orig, cv2.COLOR_BGR2HSV)
            ribbonish = ((hsv_o[..., 0] < 22) | (hsv_o[..., 0] > 160)) & (hsv_o[..., 1] > 90)
            ring = (fm_w[..., 0] > 0.9) & (content < 0.1) & ~ribbonish & \
                (cv2.cvtColor(steady, cv2.COLOR_BGR2HSV)[..., 1] < 60)
            if ring.sum() > 30:
                gain = (orig[ring].astype(np.float32).mean(0) + 1) / \
                       (steady[ring].astype(np.float32).mean(0) + 1)
                gain = np.clip(gain, 0.6, 1.8)
            else:
                gain = np.ones(3, np.float32)
            T.setdefault("gain", gain)
            T["gain"] = 0.5 * T["gain"] + 0.5 * gain           # temporal ease
            face = clean * T["gain"]

            comp = region * (1 - fm_w) + face * fm_w
            a = art_w[..., 3:4] * fm_w
            comp = comp * (1 - a) + art_w[..., :3][..., ::-1] * 255 * a

            # ribbon / sparks back in front, as added light
            valid = (fm_w[..., 0] > 0.02).astype(np.float32)
            comp = comp + ribbon_light(orig, steady.astype(np.float32) * T["gain"], valid,
                                       content) * fm_w

            if debug:
                cv2.polylines(comp, [(corners - [bx0, by0]).astype(np.int32)], True, (0, 255, 0), 1)
            out[by0:by1, bx0:bx1] = comp
        frame_out = np.clip(out, 0, 255).astype(np.uint8)

        # the wet floor still mirrors each tile's ORIGINAL logo: clean the
        # floor in the columns below the tiles, never the tiles themselves
        zone = np.zeros((OH, OW), np.uint8)
        tiles_px = np.zeros((OH, OW), np.uint8)
        for T in tiles:
            c = apply(T["Ms"][t], box_corners(T["box"])) * UP
            x0c, x1c = int(max(0, c[:, 0].min() - 24)), int(min(OW, c[:, 0].max() + 24))
            if x1c > x0c:
                zone[:, x0c:x1c] = 1
            cv2.fillConvexPoly(tiles_px, c.astype(np.int32), 1)
        zone[cv2.dilate(tiles_px, np.ones((15, 15), np.uint8)) > 0] = 0
        frame_out = clean_floor(frame_out, zone)

        enc.stdin.write(frame_out.tobytes())
        if t % 40 == 0:
            print("  frame", t)
    enc.stdin.close()
    enc.wait()
    print("wrote", out_path)


if __name__ == "__main__":
    main()
