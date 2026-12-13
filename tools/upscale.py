# AI super-resolution helper (Real-ESRGAN x4plus via spandrel, on the Mac's
# GPU through MPS). Used by the asset pipelines to redraw low-resolution
# stills and video frames with real detail instead of plain resampling.
#
# Needs: torch, spandrel, opencv, numpy, and the model weights
#   RealESRGAN_x4plus.pth  (github.com/xinntao/Real-ESRGAN releases v0.1.0)
# located by $ESRGAN_MODEL or assets_src/models/RealESRGAN_x4plus.pth.
#
# CLI:  $VENV/bin/python tools/upscale.py in.png out.png [--scale 2]

import os
import sys

import cv2
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODEL = os.environ.get("ESRGAN_MODEL",
                       os.path.join(ROOT, "assets_src", "models", "RealESRGAN_x4plus.pth"))

_model = None
_device = None


def _load():
    global _model, _device
    if _model is None:
        import torch
        from spandrel import ModelLoader
        _device = torch.device("mps" if torch.backends.mps.is_available() else "cpu")
        _model = ModelLoader().load_from_file(MODEL).to(_device).eval()
    return _model, _device


def sr4(bgr, tile=384, pad=16):
    """4x super-resolution of a BGR uint8 image, processed in overlapping
    tiles so large inputs fit in GPU memory."""
    import torch
    model, dev = _load()
    h, w = bgr.shape[:2]
    rgb = bgr[..., ::-1].astype(np.float32) / 255
    out = np.zeros((h * 4, w * 4, 3), np.float32)
    for y0 in range(0, h, tile):
        for x0 in range(0, w, tile):
            y1, x1 = min(h, y0 + tile), min(w, x0 + tile)
            py0, px0 = max(0, y0 - pad), max(0, x0 - pad)
            py1, px1 = min(h, y1 + pad), min(w, x1 + pad)
            t = torch.from_numpy(np.ascontiguousarray(rgb[py0:py1, px0:px1].transpose(2, 0, 1)))
            with torch.no_grad():
                r = model(t[None].to(dev))[0].clamp(0, 1).cpu().numpy().transpose(1, 2, 0)
            oy, ox = (y0 - py0) * 4, (x0 - px0) * 4
            out[y0 * 4:y1 * 4, x0 * 4:x1 * 4] = r[oy:oy + (y1 - y0) * 4, ox:ox + (x1 - x0) * 4]
    return (out[..., ::-1] * 255 + 0.5).clip(0, 255).astype(np.uint8)


def upscale(img, scale=2.0, size=None):
    """Super-resolve then resample to `scale` x (or an exact (w, h) `size`).
    Handles BGR, BGRA (alpha resized smoothly, colour via the model) and
    grey images."""
    if img.ndim == 2:
        img = cv2.cvtColor(img, cv2.COLOR_GRAY2BGR)
        grey = True
    else:
        grey = False
    h, w = img.shape[:2]
    tw, th = size if size else (int(round(w * scale)), int(round(h * scale)))
    alpha = None
    if img.shape[2] == 4:
        alpha = img[..., 3]
        bgr = img[..., :3].copy()
        # keep colour at the edges meaningful where alpha is 0
        if (alpha < 255).any():
            m = (alpha < 8).astype(np.uint8) * 255
            bgr = cv2.inpaint(bgr, m, 3, cv2.INPAINT_TELEA) if m.any() and m.mean() < 250 else bgr
    else:
        bgr = img
    big = sr4(bgr)
    out = cv2.resize(big, (tw, th), interpolation=cv2.INTER_AREA)
    if alpha is not None:
        a = cv2.resize(alpha, (tw, th), interpolation=cv2.INTER_CUBIC)
        out = np.dstack([out, a])
    if grey:
        out = cv2.cvtColor(out, cv2.COLOR_BGR2GRAY)
    return out


if __name__ == "__main__":
    src, dst = sys.argv[1], sys.argv[2]
    s = float(sys.argv[sys.argv.index("--scale") + 1]) if "--scale" in sys.argv else 2.0
    im = cv2.imread(src, cv2.IMREAD_UNCHANGED)
    cv2.imwrite(dst, upscale(im, s))
    print(dst, im.shape, "->", cv2.imread(dst, cv2.IMREAD_UNCHANGED).shape)
