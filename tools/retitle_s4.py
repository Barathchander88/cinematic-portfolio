# Retitles the twelve project screens of scene 4.
#
# The cards are sprites cut from the reference (tools/extract_s4.py), so each
# title is painted into the pixels at the card's own angle. For every card this
# script erases the old title block (only its bright text pixels, inpainted
# from the dark screen around them) and sets the new title + subtitle in a
# flat canvas, then warps that canvas onto the measured title-block quad so it
# sits in the card's perspective. The artwork on the right of each screen is
# untouched.
#
# Originals are kept in assets_src/s4_cards_orig/ (copied on the first run), so
# the script always starts from clean art and can be re-run after edits.
#
# Needs: opencv-python, numpy, pillow, fonttools, brotli.

import io
import os
import shutil

import cv2
import numpy as np
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), "..")
CARDS_DIR = os.path.join(ROOT, "public", "projects")
ORIG = os.path.join(ROOT, "assets_src", "s4_cards_orig")
SS = 4  # supersampling for the type

# The sprites are cut from a 1600x900 reference, so on a large high-DPI screen
# they would be shown ~1.6x (cards 13-14 ~2.3x) their size. Each card is
# rebuilt from its original super-resolved by Real-ESRGAN (tools/upscale.py)
# at R x, and the type is set at that resolution. The page sizes cards from
# their layout boxes, so the bigger sprites drop in unchanged.
HR_CACHE = os.path.join(ROOT, "assets_src", "_cache", "s4_hr")


def scale_of(name):
    return 3 if name in ("p13_learning", "p14_aqua", "p15_news") else 2


def hires_original(name):
    """The card's clean original, super-resolved (cached)."""
    R = scale_of(name)
    os.makedirs(HR_CACHE, exist_ok=True)
    p = os.path.join(HR_CACHE, "%s_x%d.png" % (name, R))
    if not os.path.exists(p):
        import sys
        sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
        import upscale
        o = cv2.imread(os.path.join(ORIG, name + ".png"), cv2.IMREAD_UNCHANGED)
        cv2.imwrite(p, upscale.upscale(o, R))
    return cv2.imread(p, cv2.IMREAD_UNCHANGED)

# sprite file -> title-block quad in sprite px (TL, TR, BR, BL), title lines,
# subtitle
CARDS = {
    "p01_timeless": ([(86, 98), (192, 147), (180, 205), (72, 158)],
                     ["Verified", "In Minutes"],
                     "Background check reports, as PDF."),
    "p02_game": ([(84, 68), (158, 98), (142, 180), (68, 150)],
                 ["Laptops", "Made", "New Again"],
                 "Refurbished store & repairs."),
    "p03_build": ([(55, 95), (185, 95), (185, 202), (55, 202)],
                  ["Make", "Brands", "Visible"],
                  "18-page advertising agency site."),
    "p04_driven": ([(48, 163), (150, 126), (162, 180), (60, 220)],
                   ["Impressions", "That Count"],
                   "Paid-media portfolio & case studies."),
    "p05_ideas": ([(59, 58), (126, 64), (122, 124), (56, 118)],
                  ["Ideas Into", "Reality"],
                  "AI images, ads & video."),
    "p06_sound": ([(46, 72), (97, 72), (97, 136), (46, 136)],
                  ["Search", "Every", "Video"],
                  "YouTube & Instagram search."),
    "p07_food": ([(45, 71), (103, 71), (103, 140), (45, 140)],
                 ["Billing", "That", "Shines"],
                 "Jewellery billing & inventory."),
    "p08_travel": ([(48, 73), (97, 73), (97, 136), (48, 136)],
                   ["Posts", "On", "Autopilot"],
                   "AI social media generation."),
    "p09_space": ([(50, 58), (100, 56), (102, 133), (53, 136)],
                  ["Sourcing", "Made", "Simple"],
                  "Live client website."),
    "p10_play": ([(70, 138), (135, 117), (145, 197), (80, 218)],
                 ["Creativity", "Meets", "AI"],
                 "LinkedIn visuals, generated."),
    "p11_cleaner": ([(74, 68), (160, 72), (158, 173), (73, 170)],
                    ["Spend", "With", "Clarity"],
                    "AI financial decision assistant."),
    "p12_steps": ([(44, 80), (125, 80), (125, 167), (44, 167)],
                  ["Workflows", "That", "Heal"],
                  "AI debugging & safe recovery."),
    # cards 13 and 14 have no reference counterpart: built from the food card
    # by tools/build_extra_cards.py, so they share its title-block quad
    "p13_learning": ([(17, 26), (75, 26), (75, 95), (17, 95)],
                     ["Learning", "Mapped"],
                     "Personal learning roadmaps."),
    "p14_aqua": ([(17, 26), (75, 26), (75, 95), (17, 95)],
                 ["Pure", "Water", "Online"],
                 "Water purifier company site."),
    # card 15: same food-card base (tools/build_extra_cards.py writes its
    # super-resolved base straight into HR_CACHE)
    "p15_news": ([(17, 26), (75, 26), (75, 95), (17, 95)],
                 ["News", "That Posts", "Itself"],
                 "AI news to LinkedIn, automated."),
}


def font(path, size):
    f = TTFont(os.path.join(ROOT, "public", "fonts", path))
    f.flavor = None
    buf = io.BytesIO()
    f.save(buf)
    buf.seek(0)
    return ImageFont.truetype(buf, size)


def set_block(w, h, lines, sub):
    """Flat title block, w x h px: title lines filling the top, subtitle
    under them. Returns float32 coverage for title and subtitle."""
    title_h = h * 0.80
    lead = 1.04
    # largest size whose widest line fits the width and whose stack fits
    size = int(title_h / (len(lines) * lead) * 1.25)
    while size > 6:
        f = font("bodonimoda-400.woff2", size)
        widest = max(f.getbbox(l)[2] - f.getbbox(l)[0] for l in lines)
        asc = f.getbbox("Hg")[3] - f.getbbox("Hg")[1]
        if widest <= w * 0.98 and asc * lead * len(lines) <= title_h:
            break
        size -= 1
    img_t = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(img_t)
    step = asc * lead
    top = f.getbbox("H")[1]
    y = -top
    for line in lines:
        d.text((0, y), line, font=f, fill=255)
        y += step
    sub_size = max(6, int(size * 0.30))
    fs = font("bodonimoda-400.woff2", sub_size)
    while fs.getbbox(sub)[2] > w and sub_size > 6:
        sub_size -= 1
        fs = font("bodonimoda-400.woff2", sub_size)
    img_s = Image.new("L", (w, h), 0)
    ImageDraw.Draw(img_s).text((0, y - step + asc + h * 0.07), sub, font=fs,
                               fill=255)
    return (np.asarray(img_t, np.float32) / 255,
            np.asarray(img_s, np.float32) / 255)


def retitle(name, quad, lines, sub):
    R = scale_of(name)
    rgba = hires_original(name)
    rgb = rgba[..., :3].copy()
    H, W = rgb.shape[:2]
    q = np.float32(quad) * R

    # --- erase: only the text pixels inside the block -----------------------
    region = np.zeros((H, W), np.uint8)
    cv2.fillConvexPoly(region, q.astype(np.int32), 255)
    region = cv2.dilate(region, np.ones((5 * R, 5 * R), np.uint8))
    grey = cv2.cvtColor(rgb, cv2.COLOR_BGR2GRAY).astype(np.float32)
    bg = cv2.medianBlur(rgb, 15 * R | 1)
    bgg = cv2.cvtColor(bg, cv2.COLOR_BGR2GRAY).astype(np.float32)
    text = ((grey - bgg) > 10) & (region > 0)
    text = cv2.dilate(text.astype(np.uint8) * 255, np.ones((3, 3), np.uint8),
                      iterations=2 * R)
    clean = cv2.inpaint(rgb, text, 4 * R, cv2.INPAINT_TELEA)
    # settle the inpainted area toward the smooth local background so no
    # ghost of the old letters survives
    soft = cv2.GaussianBlur(clean, (0, 0), 3 * R)
    m = cv2.GaussianBlur(text.astype(np.float32) / 255, (0, 0), 1.5 * R)[..., None]
    clean = (clean * (1 - m) + soft * m).astype(np.uint8)

    # --- set the new block flat, then warp it into the card ------------------
    bw = int(np.linalg.norm(q[1] - q[0]))
    bh = int(np.linalg.norm(q[3] - q[0]))
    t_cov, s_cov = set_block(bw * SS, bh * SS, lines, sub)
    flat = np.float32([[0, 0], [bw * SS, 0], [bw * SS, bh * SS], [0, bh * SS]])
    M = cv2.getPerspectiveTransform(flat, q * SS)
    big = (W * SS, H * SS)
    t_w = cv2.warpPerspective(t_cov, M, big, flags=cv2.INTER_LINEAR)
    s_w = cv2.warpPerspective(s_cov, M, big, flags=cv2.INTER_LINEAR)
    t_w = cv2.resize(t_w, (W, H), interpolation=cv2.INTER_AREA)
    s_w = cv2.resize(s_w, (W, H), interpolation=cv2.INTER_AREA)
    # the reference's screens are soft; match that, then a faint glow
    t_w = cv2.GaussianBlur(t_w, (0, 0), 0.35 * R)
    glow = cv2.GaussianBlur(t_w, (0, 0), 2.2 * R) * 0.18

    ink = np.float32([212, 226, 236])          # warm off-white (BGR)
    sub_ink = np.float32([150, 160, 170])
    out = clean.astype(np.float32)
    out = out * (1 - t_w[..., None]) + ink * t_w[..., None]
    out = out * (1 - s_w[..., None] * 0.9) + sub_ink * (s_w[..., None] * 0.9)
    out += ink * glow[..., None] * 0.5
    rgba = rgba.copy()
    rgba[..., :3] = np.clip(out, 0, 255).astype(np.uint8)
    cv2.imwrite(os.path.join(CARDS_DIR, name + ".png"), rgba)


if not os.path.isdir(ORIG):
    os.makedirs(ORIG)
    for n in CARDS:
        if os.path.exists(os.path.join(CARDS_DIR, n + ".png")):
            shutil.copy(os.path.join(CARDS_DIR, n + ".png"), ORIG)

# python tools/retitle_s4.py [card ...]   (default: every card)
import sys
ONLY = sys.argv[1:] or list(CARDS)
for n in ONLY:
    quad, lines, sub = CARDS[n]
    retitle(n, quad, lines, sub)
    print("retitled", n)

# A nearer card's sprite can carry a piece of a farther card in its glow
# margin, drawn over that card on the page. The game card's right margin holds
# the left edge of the ideas card, title included. Copying the new title in
# is not enough: the two cards drift by different amounts with the pointer,
# so a copy doubles the letters. Clear the owner's alpha beyond its own screen
# frame instead, so the farther card shows through as itself.
# owner sprite -> polygon (sprite px) right of its frame edge to clear
CLEAR = {"p02_game": [(329, 90), (428, 90), (428, 269), (306, 269)]}
for owner, poly in CLEAR.items():
    if owner not in ONLY:
        continue
    o = cv2.imread(os.path.join(CARDS_DIR, owner + ".png"), cv2.IMREAD_UNCHANGED)
    R = scale_of(owner)
    m = np.zeros(o.shape[:2], np.uint8)
    cv2.fillConvexPoly(m, (np.float32(poly) * R).astype(np.int32), 255)
    m = cv2.GaussianBlur(m.astype(np.float32) / 255, (0, 0), 2.5 * R)
    o[..., 3] = (o[..., 3].astype(np.float32) * (1 - m)).astype(np.uint8)
    cv2.imwrite(os.path.join(CARDS_DIR, owner + ".png"), o)
    print("cleared margin of", owner)
