#!/usr/bin/env python3
"""Render the same transparent 720×1280 jobs as Caption.swift on Linux.

Usage: /usr/bin/python3 Caption.py /absolute/path/jobs.json
Ubuntu packages: python3-pil libraqm0 libfribidi0 fonts-noto-core fonts-noto-cjk.
Pillow must have RAQM enabled. The supplied Arabic font is the site's Noto
Naskh, which includes the punctuation and digits used by mixed RTL headings.
"""
from __future__ import annotations

import json
import math
import re
import sys
import tempfile
import unicodedata
from functools import lru_cache
from pathlib import Path
from typing import NamedTuple

from PIL import Image, ImageDraw, ImageFilter, ImageFont, features

W, H, S = 720, 1280, 2
NOTO = "/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf"
CJK = "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc"
ARABIC = re.compile(r"[\u0600-\u06ff\u0750-\u077f\u08a0-\u08ff]")
HAN = re.compile(r"[\u3400-\u9fff]")
CJK_TOKENS = re.compile(r"[A-Za-z0-9]+(?:[-.:’'][A-Za-z0-9]+)*|\s+|.", re.S)
CLOSE = "，。、；：！？）》】」』”’…,.!?:;)]"
OPEN = "（《【「『“‘(["


def words(text: str, cjk: bool) -> list[str]:
    # Only break at spaces in Arabic. A Quran pause mark or other combining
    # character following a space stays with the preceding word.
    tokens = CJK_TOKENS.findall(text) if cjk else re.findall(r"\s+|\S+", text)
    output = []
    spaces = ""
    for token in tokens:
        if token.isspace():
            spaces += token
            continue
        join = token[0] in CLOSE or unicodedata.category(token[0]).startswith("M")
        if output and (join or output[-1][-1] in OPEN):
            output[-1] += spaces + token
        else:
            output.append(spaces + token)
        spaces = ""
    return output


@lru_cache(maxsize=128)
def typeface(path: str, size: int):
    # Face 2 of the Noto CJK collection is Simplified Chinese.
    return ImageFont.truetype(path, size * S, index=2 if path == CJK else 0,
                              layout_engine=ImageFont.Layout.RAQM)


class Line(NamedTuple):
    text: str
    width: int
    x: float
    baseline: int


class Block(NamedTuple):
    lines: tuple[Line, ...]
    height: int


def fit(text: str, naskh: str, largest: int, smallest: int, width: int,
        height: int, tracking: float = 0, balance: bool = False):
    """Return a centered opacity mask. All shaping happens before measuring."""
    text = text.strip()
    if not text:
        return None
    rtl, cjk = bool(ARABIC.search(text)), bool(HAN.search(text))
    path = naskh if rtl else CJK if cjk else NOTO
    opts = dict(anchor="ls", direction="rtl" if rtl else "ltr",
                language="ar" if rtl else "zh-Hans" if cjk else "en")
    # Letter spacing is reserved for simple Latin headings and credits.
    spacing = 0 if rtl or cjk or any(unicodedata.combining(ch) for ch in text) else tracking * S
    paragraphs = [words(para.strip(), cjk) for para in text.splitlines() if para.strip()]
    maxw, maxh = width * S, height * S

    @lru_cache(maxsize=2048)
    def bounds(size, value):
        face = typeface(path, size)
        left, top, right, bottom = face.getbbox(value, **opts)
        return left, top, right + math.ceil(spacing * (len(value)-1)), bottom

    def layout(size: int, limit: int) -> Block | None:
        wrapped = []
        for paragraph in paragraphs:
            line = ""
            for token in paragraph:
                candidate = line + token if line else token.lstrip()
                left, _, right, _ = bounds(size, candidate)
                if right - left > limit:
                    if not line:
                        return None
                    wrapped.append(line)
                    line = token.lstrip()
                    left, _, right, _ = bounds(size, line)
                    if right - left > limit:
                        return None
                else:
                    line = candidate
            if line:
                wrapped.append(line)
        advance = round(size*S*(1.47 if rtl else 1.26))
        gap = round(size*S*(.23 if rtl else .25))
        lines, h = [], 0
        for line in wrapped:
            left, top, right, bottom = bounds(size, line)
            baseline = -top if not lines else max(lines[-1].baseline + advance, h + gap - top)
            h = baseline + bottom
            if h > maxh:
                return None
            lines.append(Line(line, right-left, maxw/2 - (left+right)/2, baseline))
        return Block(tuple(lines), h) if lines and h > 0 else None

    size = largest
    best = layout(size, maxw)
    if best is None:
        low, high = smallest, largest-1
        while low <= high:
            trial = (low+high)//2
            block = layout(trial, maxw)
            if block:
                size, best, low = trial, block, trial+1
            else:
                high = trial-1
    if best is None:
        raise ValueError(f"Text does not fit at {smallest}px: {text!r}")

    if balance and len(best.lines) > 1:
        def score(block):
            widest = max(line.width for line in block.lines)
            return sum((widest-line.width)**2 for line in block.lines) + .03*(maxw-widest)**2

        for k in range(1, 11):
            other = layout(size, round(maxw*(1-.035*k)))
            if other and len(other.lines) == len(best.lines) and score(other) < score(best):
                best = other

    # Supersample only the text, then downsample the coverage mask so fine
    # Arabic vowel marks have clean, translucent edges even on a dark sky.
    face = typeface(path, size)
    pad = 6*S
    mask = Image.new("L", (maxw+2*pad, best.height+2*pad))
    pen = ImageDraw.Draw(mask)
    for line in best.lines:
        x, y = pad + line.x, pad + line.baseline
        if spacing:
            for i, ch in enumerate(line.text):
                pen.text((round(x + face.getlength(line.text[:i]) + i*spacing), y),
                         ch, font=face, fill=255, **opts)
        else:
            pen.text((round(x), y), line.text, font=face, fill=255, **opts)
    bbox = mask.getbbox()
    if not bbox or bbox[0] == 0 or bbox[1] == 0 or bbox[2] == mask.width or bbox[3] == mask.height:
        raise ValueError(f"Missing or clipped glyphs: {text!r}")
    mask = mask.crop(bbox)
    return mask.resize((math.ceil(mask.width/S), math.ceil(mask.height/S)), Image.Resampling.LANCZOS)


@lru_cache(maxsize=1)
def background():
    base = Image.new("RGBA", (W, H), "#020a1b")
    stops = [(0,.11), (418,.14), (577,.21), (691,0), (944,0), (1199,.46), (H,.5)]
    alpha = Image.new("L", (1,H))
    alpha.putdata([round(255*(a+(b-a)*(y-y0)/(y1-y0)))
                   for (y0,a),(y1,b) in zip(stops,stops[1:]) for y in range(y0,y1)])
    base.putalpha(alpha.resize((W,H), Image.Resampling.NEAREST))
    star = Image.new("RGBA", (192*S,24*S))
    pen = ImageDraw.Draw(star)
    for side in (-1,1):
        pen.line(((96+15*side)*S,12*S,(96+88*side)*S,12*S), fill="#ffdf9db3", width=S)
    points = []
    for k in range(16):
        r = 8 if k%2 == 0 else 3.8
        a = math.pi*k/8
        points.append((round(S*(96+r*math.cos(a))), round(S*(12+r*math.sin(a)))))
    pen.polygon(points, fill="#ffe3ad")
    base.alpha_composite(star.resize((192,24), Image.Resampling.LANCZOS), (W//2-96,120))
    return base


def place(base, mask, y, ink):
    if mask is None:
        return
    x, y = round((W-mask.width)/2), round(y-mask.height/2)
    margin = 14
    glow = Image.new("L", (mask.width+2*margin, mask.height+2*margin))
    glow.paste(mask, (margin,margin))
    shade = Image.new("RGBA", glow.size, "#00091a")
    shade.putalpha(glow.filter(ImageFilter.GaussianBlur(3)).point(lambda x: x*.72))
    base.alpha_composite(shade, (x-margin, y+2-margin))
    fg = Image.new("RGBA", mask.size, ink)
    fg.putalpha(mask)
    base.alpha_composite(fg, (x,y))


def render(job):
    font = job["font"]
    label = fit(job["label"], font, 31 if ARABIC.search(job["label"]) else 25, 16, 600, 55, .7)
    hint = fit(job["hint"], font, 36 if ARABIC.search(job["hint"]) else 30, 17, 595, 118, balance=True)
    h = hint.height if hint else 0
    arabic = fit(job["ar"], font, 68, 17, 619, min(298,384-h), balance=True)
    if arabic is None:
        raise ValueError("Missing Arabic")
    gap = 40 if arabic.height <= 170 else 28
    total = arabic.height+gap+h
    top = max(164, min(334-total/2, 573-total))
    base = background().copy()
    place(base, label, 86, "#f9f7ef")
    place(base, arabic, top+arabic.height/2, "#fffcf4")
    place(base, hint, top+arabic.height+gap+h/2, "#ffdfac")
    parts = job["credit"].split(" / ")
    if len(parts) == 2:
        place(base, fit(parts[0], font, 22,13,602,52,.32), 1143, "#e1e5e2")
        place(base, fit(parts[1], font, 24,15,602,32,1.25), 1192, "#ffe2af")
    else:
        place(base, fit(job["credit"], font, 22,13,596,78,.35), 1160, "#f4e5c8")
    path = Path(job["file"])
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, suffix=".png", delete=False) as tmp:
        tmpfile = Path(tmp.name)
    try:
        base.save(tmpfile, format="PNG", compress_level=4)
        tmpfile.replace(path)
    finally:
        tmpfile.unlink(missing_ok=True)


def main():
    if len(sys.argv) != 2:
        raise SystemExit("Usage: Caption.py /absolute/path/jobs.json")
    if not features.check_feature("raqm"):
        raise SystemExit("Pillow with RAQM is required for Arabic. Install libraqm0, libfribidi0 "
                         "and a RAQM-enabled Pillow wheel, then retry.")
    jobs = json.load(sys.stdin) if sys.argv[1] == "-" else json.loads(Path(sys.argv[1]).read_text("utf-8"))
    if not isinstance(jobs, list):
        raise ValueError("Expected a JSON array of jobs")
    for job in jobs:
        try:
            render(job)
        except Exception as exc:
            raise RuntimeError(f"Could not render {job.get('file')}: {exc}") from exc
    print(f"Rendered {len(jobs)} caption overlays")


if __name__ == "__main__":
    main()
