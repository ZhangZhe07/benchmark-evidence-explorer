"""Package the static Vite build as a browser-openable HTML file."""

from base64 import b64encode
from pathlib import Path
import re


DIST = Path(__file__).resolve().parent / "dist"


def embed(page, pattern, media_type):
    def replace(match):
        path = (DIST / match["path"]).resolve()
        if not path.is_relative_to(DIST):
            raise ValueError(f"Asset outside the build folder: {path}")
        encoded = b64encode(path.read_bytes()).decode("ascii")
        return f'{match["prefix"]}data:{media_type};base64,{encoded}"'

    page, count = re.subn(pattern, replace, page)
    if count != 1:
        raise ValueError(f"Expected one {media_type} asset, found {count}")
    return page


def main():
    page = (DIST / "index.html").read_text(encoding="utf-8")
    for pattern, media_type in (
        (r'(?P<prefix><script type="module" crossorigin src=")(?P<path>\./assets/[^"]+\.js)"', "text/javascript"),
        (r'(?P<prefix><link rel="stylesheet" crossorigin href=")(?P<path>\./assets/[^"]+\.css)"', "text/css"),
        (r'(?P<prefix><link rel="icon" type="image/png" href=")(?P<path>\./mark\.png)"', "image/png"),
    ):
        page = embed(page, pattern, media_type)
    (DIST / "打开评测指南.html").write_text(page, encoding="utf-8")


if __name__ == "__main__":
    main()
