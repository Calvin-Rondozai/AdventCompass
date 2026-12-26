"""Fit brand PNGs to their slots: splash (circle-safe), adaptive icon, in-app mark, heroes."""
from pathlib import Path

from PIL import Image
import numpy as np

ROOT = Path(__file__).resolve().parents[1] / "assets"
SIZE = 1024


def visible_bbox(im: Image.Image, alpha_min: int = 16):
    a = np.array(im.convert("RGBA"))
    ys, xs = np.where(a[:, :, 3] > alpha_min)
    if len(xs) == 0:
        return (0, 0, im.width, im.height)
    return int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1


def crop_visible(im: Image.Image) -> Image.Image:
    return im.convert("RGBA").crop(visible_bbox(im))


def fit_on_square(crop: Image.Image, size: int, fill: float) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    w, h = crop.size
    max_side = max(int(size * fill), 1)
    scale = max_side / max(w, h)
    nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas.paste(resized, ((size - nw) // 2, (size - nh) // 2), resized)
    return canvas


def fit_hero(im: Image.Image, size: int = 1600, pad: float = 0.06) -> Image.Image:
    crop = crop_visible(im)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    w, h = crop.size
    max_side = int(size * (1 - 2 * pad))
    scale = min(max_side / w, max_side / h)
    nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas.paste(resized, ((size - nw) // 2, (size - nh) // 2), resized)
    return canvas


def main() -> None:
    mark = crop_visible(Image.open(ROOT / "splash-mark-square.png"))

    # Android 12 splash / iOS splash: keep the wings inside the circular mask on every density.
    splash = fit_on_square(mark, SIZE, 0.56)
    splash.save(ROOT / "splash-mark-square.png", optimize=True)
    splash.save(ROOT / "splash-icon.png", optimize=True)

    # Adaptive foreground: inner 66% is the safe zone. 62% leaves a little room.
    fit_on_square(mark, SIZE, 0.62).save(ROOT / "icon-adaptive-fg.png", optimize=True)

    # In-app / notification mark: fills the well without touching the rounded corners.
    fit_on_square(mark, SIZE, 0.86).save(ROOT / "ico.png", optimize=True)

    icon = Image.open(ROOT / "icon.png").convert("RGBA")
    icon.resize((512, 512), Image.Resampling.LANCZOS).save(ROOT / "favicon.png", optimize=True)

    for name in ("hero-morning.png", "hero-afternoon.png", "hero-evening.png", "hero-night.png"):
        path = ROOT / "img" / name
        fit_hero(Image.open(path)).save(path, optimize=True)


if __name__ == "__main__":
    main()
