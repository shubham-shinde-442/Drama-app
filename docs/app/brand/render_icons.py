# Rasterise the DramaClips L3 mark (scratchpad/logos/3-monogram/mark.svg, viewBox 512) with Pillow.
import math, sys
from PIL import Image, ImageDraw
BG, PINK, GOLD = (13, 11, 18, 255), (255, 61, 129, 255), (255, 201, 77, 255)
def ring():
    pts = []
    a0, a1 = math.atan2(121.01 - 256, 441.87 - 256), math.atan2(390.99 - 256, 441.87 - 256)
    # outer arc r210 around (256,256), counter-clockwise from a0 to a1 (the long way)
    end = a1 - 2 * math.pi
    for i in range(361): t = a0 + (end - a0) * i / 360; pts.append((256 + 210 * math.cos(t), 256 + 210 * math.sin(t)))
    # inner arc r130 around (281,256), clockwise from +40deg to -40deg the long way
    b0 = math.atan2(339.56 - 256, 380.59 - 281); b1 = math.atan2(172.44 - 256, 380.59 - 281) + 2 * math.pi
    for i in range(361): t = b0 + (b1 - b0) * i / 360; pts.append((281 + 130 * math.cos(t), 256 + 130 * math.sin(t)))
    return pts
TRI = [(231, 172), (417, 256), (231, 340)]
def render(size, mark_frac, bg=None, mono=None, radius=0):
    ss = 4; S = size * ss
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    if bg: d.rounded_rectangle([0, 0, S - 1, S - 1], radius=radius * ss, fill=bg) if radius else d.rectangle([0, 0, S, S], fill=bg)
    k = S * mark_frac / 512; off = (S - 512 * k) / 2
    tf = lambda p: [(off + x * k, off + y * k) for x, y in p]
    d.polygon(tf(ring()), fill=mono or PINK); d.polygon(tf(TRI), fill=mono or GOLD)
    return im.resize((size, size), Image.LANCZOS)
root = sys.argv[1]
F = 0.8  # same as icon.svg (scale 1.6 on 1024 -> 0.8 of the box)
out = {
 "app/icons/icon-192.png": render(192, F, BG), "app/icons/icon-512.png": render(512, F, BG),
 "app/icons/apple-touch-icon.png": render(180, F, BG), "app/icons/icon-maskable-512.png": render(512, 0.62, BG),
 "native/assets/images/icon.png": render(1024, F, BG), "native/assets/images/favicon.png": render(48, F, BG),
 "native/assets/images/splash-icon.png": render(1024, 0.6),
 "native/assets/images/android-icon-foreground.png": render(512, 0.6),
 "native/assets/images/android-icon-background.png": Image.new("RGBA", (512, 512), BG),
 "native/assets/images/android-icon-monochrome.png": render(432, 0.6, mono=(255, 255, 255, 255)),
}
for p, im in out.items():
    (im.convert("RGB") if p.endswith(("icon.png", "favicon.png", "background.png")) or "app/icons" in p else im).save(f"{root}/{p}")
    print(p, im.size)
