# Builds scene two's film (public/media/universe.mp4 + universe.jpg) from the
# generated clip assets_src/universe_src.mp4 (1280x720, 24fps, 10s),
# delivered at 1920x1080.
#
# The clip is used as delivered; this drops the audio track and moves the moov
# atom up front for instant start. The corner captions ("AI / ENGINEER",
# "TOOLS / IDEAS / PEOPLE / IMPACT") are DOM now (.universe__corner in
# index.html): the film is cover-cropped, so on narrow screens burned-in
# corners were cut off. --burn-captions restores the old burned-in version.
#
#   $VENV/bin/python tools/build_universe.py [--burn-captions]

import os
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets_src", "universe_src.mp4")
# tiles re-faced by tools/retile_universe.py (1080p), when present
FIXED = os.path.join(ROOT, "assets_src", "universe_fixed.mp4")
if os.path.exists(FIXED):
    SRC = FIXED
MEDIA = os.path.join(ROOT, "public", "media")
OVERLAY = os.path.join(ROOT, "assets_src", "universe_captions.png")
W, H = 1280, 720                         # caption layout space (the clip's size)
OUT_W, OUT_H = 1920, 1080                # delivered size: the film runs full-bleed
SS = 3                                   # supersample, then downscale

FONT = "/System/Library/Fonts/Helvetica.ttc"
RED = (226, 92, 70)
GREY = (170, 170, 170)

# (lines, anchor x, anchor y, align, colour, alpha, size, tracking)
BLOCKS = [
# (the mid-height side captions of the original were dropped: the generated
#  clip keeps tiles at both edges there, so any text would sit on a card)
    (["AI", "ENGINEER"], 38, 654, "left", RED, 0.86, 13, 3.6),
    (["TOOLS", "IDEAS", "PEOPLE", "IMPACT"], W - 38, 612, "right", RED, 0.80, 11, 3.4),
]


def tracked_width(draw, text, font, track):
    w = 0
    for ch in text:
        w += draw.textlength(ch, font=font) + track
    return w - track


def draw_tracked(draw, x, y, text, font, track, fill):
    for ch in text:
        draw.text((x, y), ch, font=font, fill=fill)
        x += draw.textlength(ch, font=font) + track


def build_overlay():
    """Captions are set at the delivered size, after the upscale, so the
    letters stay crisp rather than being resampled with the footage."""
    k = OUT_W / W
    big = Image.new("RGBA", (OUT_W * SS, OUT_H * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    for lines, ax, ay, align, rgb, alpha, size, track in BLOCKS:
        ax, ay, size, track = ax * k, ay * k, size * k, track * k
        font = ImageFont.truetype(FONT, int(round(size * SS)), index=1)   # Helvetica Bold
        lead = size * 1.75 * SS
        fill = rgb + (int(255 * alpha),)
        for i, line in enumerate(lines):
            tw = tracked_width(d, line, font, track * SS)
            x = ax * SS if align == "left" else ax * SS - tw
            draw_tracked(d, x, ay * SS + i * lead, line, font, track * SS, fill)
    big.resize((OUT_W, OUT_H), Image.LANCZOS).save(OVERLAY)


def src_width():
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0",
                          "-show_entries", "stream=width", "-of", "csv=p=0", SRC],
                         capture_output=True, text=True, check=True).stdout
    return int(out.strip())


def main():
    burn = "--burn-captions" in sys.argv
    if burn:
        build_overlay()
    dst = os.path.join(MEDIA, "universe.mp4")
    if src_width() == OUT_W:
        # tools/retile_universe.py already denoised and upscaled it
        chain = "[0:v]null[v];"
    else:
        # light temporal denoise lifts the generator's block noise,
        # Lanczos to 1080p so browsers don't stretch 720p bilinearly,
        # then a gentle unsharp to restore edge snap
        chain = ("[0:v]hqdn3d=1.2:1.0:3:3,scale=%d:%d:flags=lanczos,"
                 "unsharp=5:5:0.6:5:5:0[v];" % (OUT_W, OUT_H))
    if burn:
        inputs = ["-i", SRC, "-i", OVERLAY]
        graph = chain + "[v][1:v]overlay=0:0:format=auto,format=yuv420p"
    else:
        inputs = ["-i", SRC]
        graph = chain + "[v]format=yuv420p"
    subprocess.run(["ffmpeg", "-v", "error", "-y"] + inputs +
                   ["-filter_complex", graph,
                    "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "17",
                    "-tune", "film", "-profile:v", "high",
                    "-movflags", "+faststart", dst],
                   check=True)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", dst,
                    "-frames:v", "1", "-q:v", "3",
                    os.path.join(MEDIA, "universe.jpg")], check=True)
    print("universe film built (%d KB)" % (os.path.getsize(dst) // 1024))


if __name__ == "__main__":
    main()
