"""Pillow-rendered cards, captions and labels (this FFmpeg build has no drawtext/subtitles filter)."""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
import numpy as np

W, H = 1080, 1920
FONTS = [  # open-licence fonts only (SIL OFL); no system/proprietary fonts
    str(Path(__file__).resolve().parent.parent / "assets" / "fonts" / "LiberationSans-Bold.ttf"),
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]


def font(size):
    for p in FONTS:
        try:
            return ImageFont.truetype(p, size)
        except OSError:
            continue
    return ImageFont.load_default(size)


def wrap(draw, text, fnt, max_w):
    lines, cur = [], ""
    for word in text.split():
        trial = f"{cur} {word}".strip()
        if draw.textlength(trial, font=fnt) <= max_w:
            cur = trial
        else:
            lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


PALETTES = [((20, 30, 60), (60, 20, 50)), ((10, 50, 60), (40, 20, 70)),
            ((60, 25, 25), (20, 20, 40)), ((25, 45, 35), (15, 15, 45))]


def placeholder_card(path, index, shot_id, description, duration):
    top, bot = PALETTES[index % len(PALETTES)]
    t = np.linspace(0, 1, H)[:, None, None]
    grad = (np.array(top) * (1 - t) + np.array(bot) * t).astype("uint8")
    img = Image.fromarray(np.repeat(grad, W, axis=1))
    d = ImageDraw.Draw(img)
    d.text((W // 2, 420), shot_id.upper(), font=font(220), fill="white", anchor="mm")
    d.text((W // 2, 600), f"PLACEHOLDER  {duration:.1f}s", font=font(48), fill=(200, 200, 200), anchor="mm")
    f = font(52)
    y = 800
    for line in wrap(d, description, f, W - 200):
        d.text((W // 2, y), line, font=f, fill="white", anchor="mm")
        y += 72
    img.save(path)


def caption_png(path, text):
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    f = font(66)
    lines = wrap(d, text, f, W - 160)
    y = 1380
    for line in lines:
        d.text((W // 2, y), line, font=f, fill="white", anchor="mm",
               stroke_width=6, stroke_fill="black")
        y += 90
    img.save(path)


LABEL_X, LABEL_Y = 150, 230  # inside the centre ~80% (tall phones in cover mode crop ~10% per side) and below an app's top bar


def label_png(path, text):
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    f = font(34)
    w = d.textlength(text, font=f)
    d.rounded_rectangle((LABEL_X, LABEL_Y, LABEL_X + w + 40, LABEL_Y + 62), radius=14, fill=(0, 0, 0, 150))
    d.text((LABEL_X + 20, LABEL_Y + 31), text, font=f, fill="white", anchor="lm")
    img.save(path)


def empty_png(path):
    """Fully transparent 1080x1920 layer (used when captions are not burned in)."""
    Image.new("RGBA", (W, H), (0, 0, 0, 0)).save(path)
