"""Write WebP copies of the site's large PNG images.

The PNGs stay the source of truth (retitle_s4.py, matte.py and upscale_stills.py
all write PNG); the site loads the .webp next to each one. At quality 90 with
lossless-grade alpha the cards are visually identical and about 12x smaller
(8.1 MB -> 0.7 MB in total), so the gallery and finale arrive much sooner,
especially on phones.

Re-run after regenerating any of the PNGs:
    python tools/optimize_images.py
"""
import glob
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

FILES = (
    sorted(glob.glob(os.path.join(ROOT, "public/projects/p*.png")))
    + [os.path.join(ROOT, p) for p in (
        "public/projects/person.png",
        "public/fin/man.png",
        "public/years/figure.png",
    )]
)


def main():
    before = after = 0
    for src in FILES:
        dst = os.path.splitext(src)[0] + ".webp"
        Image.open(src).save(dst, "WEBP", quality=90, method=6, alpha_quality=100)
        a, b = os.path.getsize(src), os.path.getsize(dst)
        before += a
        after += b
        print(f"{os.path.relpath(dst, ROOT):38s} {a // 1024:5d}K -> {b // 1024:4d}K")
    print(f"total {before // 1024}K -> {after // 1024}K")


if __name__ == "__main__":
    main()
