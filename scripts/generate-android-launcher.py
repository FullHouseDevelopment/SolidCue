#!/usr/bin/env python3
"""Adaptive + legacy Android launcher icons from store/icons/icon-1024.png."""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "store" / "icons" / "icon-1024.png"
RES = ROOT / "android" / "app" / "src" / "main" / "res"

ADAPTIVE_PX = {
    "mdpi": 108,
    "hdpi": 162,
    "xhdpi": 216,
    "xxhdpi": 324,
    "xxxhdpi": 432,
}
LEGACY_PX = {
    "mdpi": 48,
    "hdpi": 72,
    "xhdpi": 96,
    "xxhdpi": 144,
    "xxxhdpi": 192,
}
ADAPTIVE_FILL = 1.0


def trim_squircle_padding(img: Image.Image, tol: int = 22) -> Image.Image:
    """Drop empty / flat dark margin so the Q can scale larger in the circle mask."""
    im = img.convert("RGBA")
    px = im.load()
    w, h = im.size
    corners = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    bg = tuple(sum(c[i] for c in corners) // 4 for i in range(3))

    def differs(x: int, y: int) -> bool:
        r, g, b, a = px[x, y]
        if a < 12:
            return False
        return (
            abs(r - bg[0]) > tol
            or abs(g - bg[1]) > tol
            or abs(b - bg[2]) > tol
            or r > 40
            or g > 40
            or b > 40
        )

    bounds = [w, h, 0, 0]
    found = False
    for y in range(h):
        for x in range(w):
            if differs(x, y):
                found = True
                bounds[0] = min(bounds[0], x)
                bounds[1] = min(bounds[1], y)
                bounds[2] = max(bounds[2], x)
                bounds[3] = max(bounds[3], y)
    if not found:
        return im
    pad = max(4, int(min(w, h) * 0.01))
    left = max(0, bounds[0] - pad)
    top = max(0, bounds[1] - pad)
    right = min(w, bounds[2] + pad + 1)
    bottom = min(h, bounds[3] + pad + 1)
    return im.crop((left, top, right, bottom))


def cover_square(img: Image.Image, size: int) -> Image.Image:
    w, h = img.size
    scale = max(size / w, size / h)
    nw, nh = int(w * scale), int(h * scale)
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - size) // 2
    top = (nh - size) // 2
    return resized.crop((left, top, left + size, top + size))


def foreground_layer(img: Image.Image, canvas_px: int) -> Image.Image:
    art = int(canvas_px * ADAPTIVE_FILL)
    tile = cover_square(img, art)
    out = Image.new("RGBA", (canvas_px, canvas_px), (0, 0, 0, 0))
    offset = (canvas_px - art) // 2
    out.paste(tile, (offset, offset))
    return out


def main() -> int:
    if not SOURCE.is_file():
        print("Missing", SOURCE, file=sys.stderr)
        return 1

    src = trim_squircle_padding(Image.open(SOURCE))

    for qualifier, px in ADAPTIVE_PX.items():
        out_dir = RES / f"drawable-{qualifier}"
        out_dir.mkdir(parents=True, exist_ok=True)
        path = out_dir / "ic_launcher_foreground.png"
        foreground_layer(src, px).save(path, optimize=True)
        print("foreground", qualifier, px)

    for qualifier, px in LEGACY_PX.items():
        out_dir = RES / f"mipmap-{qualifier}"
        out_dir.mkdir(parents=True, exist_ok=True)
        path = out_dir / "ic_launcher.png"
        cover_square(src, px).save(path, optimize=True)
        print("mipmap", qualifier, px)

    print("Done.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())