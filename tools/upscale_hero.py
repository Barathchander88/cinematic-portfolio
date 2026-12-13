# Super-resolves the hero clip (public/media/hero.mp4, packed colour|matte,
# 720x1280 per half) to 1080x1920 per half.
#
# The colour half is redrawn by Real-ESRGAN (tools/upscale.py); the matte is
# resampled smoothly and snapped to the new colour edges with a guided
# filter. Upscaled colour frames are cached in assets_src/_cache/hero_sr/ so
# re-runs only re-pack. The manifest's w/h are updated; the subject track is
# normalised, so it carries over unchanged.
#
#   $VENV/bin/python tools/upscale_hero.py
#
# Re-run after tools/build_media.py (which writes the 720p clip).

import json
import os
import shutil
import subprocess
import sys

import cv2
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import upscale  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MEDIA = os.path.join(ROOT, "public", "media")
CACHE = os.path.join(ROOT, "assets_src", "_cache", "hero_sr")
SRC = os.path.join(ROOT, "assets_src", "_cache", "hero_720.mp4")
OW, OH = 1080, 1920


def main():
    os.makedirs(CACHE, exist_ok=True)
    man_path = os.path.join(MEDIA, "manifest.json")
    man = json.load(open(man_path))
    clip = man["clips"]["hero"]
    # keep the 720p packed clip as the source of truth for re-runs
    if clip["w"] == 720 or not os.path.exists(SRC):
        shutil.copy(os.path.join(MEDIA, "hero.mp4"), SRC)
    w = 720

    cap = cv2.VideoCapture(SRC)
    frames = []
    while True:
        ok, f = cap.read()
        if not ok:
            break
        frames.append(f)
    print("hero frames", len(frames), flush=True)

    mp4 = os.path.join(MEDIA, "hero.mp4")
    webm = os.path.join(MEDIA, "hero.webm")
    enc = subprocess.Popen([
        "ffmpeg", "-v", "error", "-y",
        "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", "%dx%d" % (OW * 2, OH),
        "-r", "24", "-i", "-",
        "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "18",
        "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "5.1",
        "-color_range", "pc", "-movflags", "+faststart", mp4 + ".tmp.mp4",
        "-an", "-c:v", "libvpx-vp9", "-crf", "28", "-b:v", "0",
        "-row-mt", "1", "-cpu-used", "3", "-pix_fmt", "yuv420p", webm + ".tmp.webm"],
        stdin=subprocess.PIPE)
    for i, f in enumerate(frames):
        cpath = os.path.join(CACHE, "%03d.png" % i)
        if os.path.exists(cpath):
            col = cv2.imread(cpath)
        else:
            col = upscale.upscale(f[:, :w], size=(OW, OH))
            cv2.imwrite(cpath, col)
        m = cv2.resize(f[:, w:, 0], (OW, OH), interpolation=cv2.INTER_CUBIC)
        g = cv2.cvtColor(col, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
        m = cv2.ximgproc.guidedFilter(g, m.astype(np.float32) / 255, 3, 1e-4)
        m = (np.clip(m, 0, 1) * 255 + 0.5).astype(np.uint8)
        # transparent pixels carry no colour: keep them black, as before
        col = (col.astype(np.float32) * (m[..., None] > 2)).astype(np.uint8)
        enc.stdin.write(np.hstack([col, cv2.merge([m, m, m])]).tobytes())
        if i % 20 == 0:
            print("  hero frame", i, flush=True)
    enc.stdin.close()
    enc.wait()
    os.replace(mp4 + ".tmp.mp4", mp4)
    os.replace(webm + ".tmp.webm", webm)

    cap = cv2.VideoCapture(mp4)
    ok, fr = cap.read()
    cv2.imwrite(os.path.join(MEDIA, "hero.jpg"), fr[:, :OW], [cv2.IMWRITE_JPEG_QUALITY, 86])
    clip["w"], clip["h"] = OW, OH
    json.dump(man, open(man_path, "w"), indent=2)
    print("hero upscaled: mp4 %.1f MB, webm %.1f MB" %
          (os.path.getsize(mp4) / 1e6, os.path.getsize(webm) / 1e6))


if __name__ == "__main__":
    main()
