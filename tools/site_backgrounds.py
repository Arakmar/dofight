"""The game backdrops behind the presentation's pictures (app/site/images/bg-*.webp), made from the owner's screenshots.

    python -m tools.site_backgrounds <folder of the screenshots> [--out app/site/images]

The folder holds the game's screenshots as the owner took them (1919 x 1079 PNG: mobs-raw.png, dungeon-raw.png…); they
are kept out of the repo. Each is cropped to a part of the map with no interface and no player: the game's three
icons sit in the top-right corner (about x 1815-1919, y 0-40) and the owner's character stands in three of them, so
the crops leave both out, whatever width the page is read at (the pictures laid over them do not cover the same place
on every screen). Then it is scaled to at most 1600 pixels wide and written as WebP with nothing but the image: no
colour profile, EXIF or XMP (app/tests/sitePage.test.ts checks it). The page darkens them (app/site/style.css).
"""

import argparse
import sys
from pathlib import Path

from PIL import Image

# name on the site -> (screenshot, crop box in the screenshot's pixels: left, top, right, bottom)
BACKDROPS = {
    # section 1, « Il suit ta sous-zone »: the monsters left of centre; the character (about x 1235-1310,
    # y 730-870) and the icons are right of x 1200
    "bg-follow": ("mobs-raw.png", (0, 60, 1190, 1079)),
    # section 2, badges and mechanic sheets: a dungeon room, the icons above y 40
    "bg-badges": ("dungeon-raw.png", (300, 44, 1640, 1000)),
    # section 3, Songes: the right of the floating ruins, past the character (about x 860-940, y 365-495)
    "bg-songes": ("songes-raw.png", (980, 44, 1919, 1079)),
    # section 4, spell sheets: a fight being placed (the team is shown as creatures, no name)
    "bg-spells": ("fight-raw.png", (300, 44, 1640, 1000)),
    # section 5, trust: a snowy forest, no one in it
    "bg-trust": ("calm-raw.png", (0, 44, 1919, 1079)),
    # section 6, « Ton style »: the stone room right of the character (about x 860-940, y 410-540), with the portal
    "bg-look": ("calm-2-raw.png", (980, 44, 1919, 1079)),
}

MAX_WIDTH = 1600
QUALITY = 62


def make(src: Path, box: tuple[int, int, int, int]) -> Image.Image:
    with Image.open(src) as im:
        out = im.convert("RGB").crop(box)
    if out.width > MAX_WIDTH:
        out = out.resize((MAX_WIDTH, round(out.height * MAX_WIDTH / out.width)), Image.LANCZOS)
    return out


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("src", type=Path, help="the folder of the game's screenshots")
    ap.add_argument("--out", type=Path, default=Path(__file__).resolve().parent.parent / "app" / "site" / "images")
    args = ap.parse_args(argv)
    for name, (file, box) in BACKDROPS.items():
        src = args.src / file
        if not src.exists():
            print(f"{src}: missing", file=sys.stderr)
            return 1
        img = make(src, box)
        dest = args.out / f"{name}.webp"
        # no icc_profile, exif or xmp given: Pillow writes the image alone (a plain VP8 file)
        img.save(dest, "WEBP", quality=QUALITY, method=6)
        print(f"{dest.name}: {img.width}x{img.height}, {dest.stat().st_size / 1024:.0f} KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
