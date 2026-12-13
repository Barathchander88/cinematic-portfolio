# Super-resolves the site's still images with Real-ESRGAN (tools/upscale.py)
# so they hold up on large high-DPI screens. Every consumer sizes these from
# layout numbers or UVs, not from pixel dimensions, so they drop in as is.
#
# The 1x originals are kept in assets_src/stills_1x/ (copied on the first
# run) and every run starts from them, so it is safe to re-run.
#
#   $VENV/bin/python tools/upscale_stills.py
#
# Cards of scene 4 are handled by tools/retitle_s4.py (it upscales the clean
# art and sets the titles at the new size); the videos by
# tools/upscale_hero.py and tools/retile_universe.py.

import json
import os
import shutil
import sys

import cv2

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import upscale  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
KEEP = os.path.join(ROOT, "assets_src", "stills_1x")

# public path -> scale
STILLS = {
    "public/projects/plate.jpg": 2,
    "public/projects/person.png": 2,
    "public/fin/plate.jpg": 2,
    "public/years/2021.jpg": 4,
    "public/years/2022.jpg": 4,
    "public/years/2023.jpg": 4,
    "public/years/2024.jpg": 4,
    "public/years/2025.jpg": 4,
    "public/years/2026.jpg": 4,
    "public/years/figure.png": 3,
}

# the finale's second frame comes from the full generated photo
FRAME2_SRC = os.path.join(ROOT, "assets_src", "frame2_generated.png")
FRAME2_OUT = os.path.join(ROOT, "footer 2nd image.jpg")


def save(path, img):
    if path.endswith(".jpg"):
        cv2.imwrite(path, img, [cv2.IMWRITE_JPEG_QUALITY, 90])
    else:
        cv2.imwrite(path, img, [cv2.IMWRITE_PNG_COMPRESSION, 9])


def main():
    for rel, s in STILLS.items():
        dst = os.path.join(ROOT, rel)
        keep = os.path.join(KEEP, rel)
        if not os.path.exists(keep):
            os.makedirs(os.path.dirname(keep), exist_ok=True)
            shutil.copy(dst, keep)
        im = cv2.imread(keep, cv2.IMREAD_UNCHANGED)
        out = upscale.upscale(im, s)
        save(dst, out)
        print("%-28s %s -> %s" % (rel, im.shape[1::-1], out.shape[1::-1]), flush=True)

    # keep the timeline's recorded sizes in step
    meta_p = os.path.join(ROOT, "public", "years", "meta.json")
    meta = json.load(open(meta_p))
    for k in meta:
        im = cv2.imread(os.path.join(ROOT, "public", "years",
                                     k + (".png" if k == "figure" else ".jpg")))
        meta[k] = {"w": im.shape[1], "h": im.shape[0]}
    json.dump(meta, open(meta_p, "w"), indent=1)

    g = cv2.imread(FRAME2_SRC)
    h, w = g.shape[:2]
    th = round(w * 9 / 16)
    g = g[h - th:]                                    # 16:9, as placed before
    out = upscale.upscale(g, size=(3200, 1800))
    save(FRAME2_OUT, out)
    print("frame 2 ->", out.shape[1::-1])


if __name__ == "__main__":
    main()
