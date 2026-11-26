#!/usr/bin/env python3
"""ROOM 12 brand build. Hand-authored geometry -> SVGs, PNGs, previews and the TS geometry module.

Run:  /Users/newtonuser/testapp/.venv/bin/python native/assets/brand/build_icons.py
Outputs (all relative to native/):
  assets/brand/*.svg, assets/brand/previews/*.png, assets/images/{icon,splash-icon,favicon,android-icon-*}.png,
  src/components/brand/geometry.ts (generated, do not edit).
Concept: a 9:16 door (hallway view) with a red keyhole and two "ring" arcs. Wordmark is stroked geometric letters (no font).
"""
import math, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
NATIVE = os.path.abspath(os.path.join(HERE, "..", ".."))
IMG = os.path.join(NATIVE, "assets", "images")
PREV = os.path.join(HERE, "previews")
GEO = os.path.join(NATIVE, "src", "components", "brand", "geometry.ts")
os.makedirs(PREV, exist_ok=True)

TEXT = "#f3f0ee"   # tokens.text
RED = "#d6282f"    # tokens.primary
BG = "#0b0b0e"     # tokens.bg

# ---------------------------------------------------------------- mark geometry (local coords, 9:16 door)
MW, MH = 377.5, 676.0          # mark viewBox
DOOR = dict(x=38.0, y=38.0, w=301.5, h=564.0, r=4.0, sw=36.0)  # stroke centre line; outer box 20..357.5 x 20..620 (337.5 x 600 = 9:16)
KCX, KCY, KR = MW / 2, 290.0, 44.0
SLOT = [(KCX - 17, KCY + 30), (KCX + 17, KCY + 30), (KCX + 36, KCY + 122), (KCX - 36, KCY + 122)]
ARC_R, ARC_W = 96.0, 20.0
KNOB = (288.0, 430.0, 15.0)         # door knob (cx, cy, r)
SILL = dict(x=70.0, y=640.0, w=237.5, h=18.0)   # light under the door (rounded bar)
ARCS = [(-38, 38), (142, 218)]  # degrees, y down


def arc_pts(cx, cy, r, a0, a1, step=3.0, ry=None):
    ry = r if ry is None else ry
    n = max(2, int(abs(a1 - a0) / step) + 1)
    return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / (n - 1))),
             cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / (n - 1)))) for i in range(n)]


def rrect_pts(x, y, w, h, r):
    p = []
    for cx, cy, a in ((x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180)):
        p += arc_pts(cx, cy, r, a, a + 90, 6)
    return p


# ---------------------------------------------------------------- wordmark geometry (cell height 100, stroke 13)
SW = 13.0
H0, H1 = SW / 2, 100 - SW / 2   # centre-line top / bottom


def L_R():
    W = 56.0
    rb = (52 - H0) / 2
    cx = W - H0 - rb
    bowl = [(H0, H0), (cx, H0)] + arc_pts(cx, H0 + rb, rb, -90, 90, 6) + [(H0, 52)]
    return W, [[(H0, H1), (H0, H0)] + bowl[1:], [(cx - 2, 52), (W - H0, H1)]]


def L_O():
    W = 70.0
    return W, [arc_pts(W / 2, 50, (W - SW) / 2, 0, 360, 4, ry=(100 - SW) / 2)]


def L_M():
    W = 84.0
    return W, [[(H0, H1), (H0, H0), (W / 2, 66), (W - H0, H0), (W - H0, H1)]]


def L_1():
    W = 34.0
    x = W - H0 - 2
    return W, [[(H0, 30), (x, H0), (x, H1)]]


def L_2():
    W = 60.0
    r = (W - SW) / 2
    cy = H0 + r
    return W, [arc_pts(W / 2, cy, r, 182, 400, 6) + [(H0, H1), (W - H0, H1)]]


LETTERS = {"R": L_R, "O": L_O, "M": L_M, "1": L_1, "2": L_2}
GAP, SPACE = 12.0, 40.0


def wordmark_strokes():
    """-> (width, [(group, polyline)]) group 'a' = ROOM, 'b' = 12"""
    out, x = [], 0.0
    for gi, word in enumerate(("ROOM", "12")):
        for ch in word:
            W, lines = LETTERS[ch]()
            for ln in lines:
                out.append(("a" if gi == 0 else "b", [(px + x, py) for px, py in ln]))
            x += W + GAP
        x += SPACE - GAP
    return x - SPACE, out


WM_W, WM_STROKES = wordmark_strokes()

# ---------------------------------------------------------------- scene = list of primitives
# ('rrect', x,y,w,h,r,sw,color)  ('circle',cx,cy,r,color) ('poly',pts,color) ('arc',cx,cy,r,a0,a1,sw,color) ('line',pts,sw,color)


def mark_scene(door=TEXT, accent=RED):
    s = [("rrect", DOOR["x"], DOOR["y"], DOOR["w"], DOOR["h"], DOOR["r"], DOOR["sw"], door),
         ("circle", KCX, KCY, KR, accent), ("poly", SLOT, accent)]
    for a0, a1 in ARCS:
        s.append(("arc", KCX, KCY, ARC_R, a0, a1, ARC_W, accent))
    s.append(("circle",) + KNOB + (door,))
    s.append(("line", [(SILL["x"] + SILL["h"] / 2, SILL["y"] + SILL["h"] / 2), (SILL["x"] + SILL["w"] - SILL["h"] / 2, SILL["y"] + SILL["h"] / 2)], SILL["h"], accent))
    return s


def wordmark_scene(a=TEXT, b=RED):
    return [("line", pts, SW, a if g == "a" else b) for g, pts in WM_STROKES]


def xf(scene, sx, tx, ty):
    """scale uniformly by sx and translate"""
    P = lambda p: (p[0] * sx + tx, p[1] * sx + ty)
    out = []
    for e in scene:
        k = e[0]
        if k == "rrect": out.append((k, e[1] * sx + tx, e[2] * sx + ty, e[3] * sx, e[4] * sx, e[5] * sx, e[6] * sx, e[7]))
        elif k == "circle": out.append((k, e[1] * sx + tx, e[2] * sx + ty, e[3] * sx, e[4]))
        elif k == "poly": out.append((k, [P(p) for p in e[1]], e[2]))
        elif k == "arc": out.append((k, e[1] * sx + tx, e[2] * sx + ty, e[3] * sx, e[4], e[5], e[6] * sx, e[7]))
        elif k == "line": out.append((k, [P(p) for p in e[1]], e[2] * sx, e[3]))
    return out


# ---------------------------------------------------------------- SVG emit
f = lambda v: ("%.2f" % v).rstrip("0").rstrip(".")


def svg_elems(scene):
    o = []
    for e in scene:
        k = e[0]
        if k == "rrect":
            o.append(f'<rect x="{f(e[1])}" y="{f(e[2])}" width="{f(e[3])}" height="{f(e[4])}" rx="{f(e[5])}" fill="none" stroke="{e[7]}" stroke-width="{f(e[6])}"/>')
        elif k == "circle":
            o.append(f'<circle cx="{f(e[1])}" cy="{f(e[2])}" r="{f(e[3])}" fill="{e[4]}"/>')
        elif k == "poly":
            o.append('<path d="M' + " L".join(f"{f(x)} {f(y)}" for x, y in e[1]) + f' Z" fill="{e[2]}"/>')
        elif k == "arc":
            p0, p1 = arc_pts(e[1], e[2], e[3], e[4], e[5], 1)[0], arc_pts(e[1], e[2], e[3], e[4], e[5], 1)[-1]
            o.append(f'<path d="M{f(p0[0])} {f(p0[1])} A{f(e[3])} {f(e[3])} 0 0 1 {f(p1[0])} {f(p1[1])}" fill="none" stroke="{e[7]}" stroke-width="{f(e[6])}" stroke-linecap="round"/>')
        elif k == "line":
            o.append('<path d="M' + " L".join(f"{f(x)} {f(y)}" for x, y in e[1]) + f'" fill="none" stroke="{e[3]}" stroke-width="{f(e[2])}" stroke-linecap="round" stroke-linejoin="round"/>')
    return "\n  ".join(o)


def svg_doc(w, h, scene, title, bg=None):
    r = f'<rect width="{f(w)}" height="{f(h)}" fill="{bg}"/>\n  ' if bg else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {f(w)} {f(h)}" width="{f(w)}" height="{f(h)}" role="img" aria-label="{title}">\n'
            f'  <title>{title}</title>\n  {r}{svg_elems(scene)}\n</svg>\n')


# ---------------------------------------------------------------- raster
SS = 4


def hexrgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def draw_scene(img, scene, ss=SS):
    d = ImageDraw.Draw(img)
    S = lambda v: v * ss
    for e in scene:
        k = e[0]
        if k == "circle":
            d.ellipse([S(e[1] - e[3]), S(e[2] - e[3]), S(e[1] + e[3]), S(e[2] + e[3])], fill=hexrgb(e[4]))
        elif k == "poly":
            d.polygon([(S(x), S(y)) for x, y in e[1]], fill=hexrgb(e[2]))
        else:
            if k == "rrect":
                pts = rrect_pts(e[1], e[2], e[3], e[4], e[5]); pts.append(pts[0]); sw, col = e[6], e[7]
            elif k == "arc":
                pts = arc_pts(e[1], e[2], e[3], e[4], e[5], 1.5); sw, col = e[6], e[7]
            else:
                pts, sw, col = e[1], e[2], e[3]
            c = hexrgb(col)
            for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
                dx, dy = x1 - x0, y1 - y0
                L = math.hypot(dx, dy) or 1
                nx, ny = -dy / L * sw / 2, dx / L * sw / 2
                d.polygon([(S(x0 + nx), S(y0 + ny)), (S(x1 + nx), S(y1 + ny)), (S(x1 - nx), S(y1 - ny)), (S(x0 - nx), S(y0 - ny))], fill=c)
            for x, y in pts:
                d.ellipse([S(x - sw / 2), S(y - sw / 2), S(x + sw / 2), S(y + sw / 2)], fill=c)


def gradient(size, c0, c1, c2=None):
    """diagonal-ish vertical gradient top->bottom with slight left-right tilt"""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / (size - 1)
    t = np.clip(yy * 0.85 + xx * 0.15, 0, 1)[..., None]
    a, b = np.array(hexrgb(c0), np.float32), np.array(hexrgb(c1), np.float32)
    return Image.fromarray((a + (b - a) * t).astype(np.uint8), "RGB")


def icon_art(size=1024, mark_h=740.0, with_bg=True, mark_cy=None, door=TEXT, accent=RED, glow=True, interior=True):
    """full-bleed square artwork; mark_h = outer door height in px at size 1024 scale"""
    K = SS
    big = size * K
    k = size / 1024
    sc = (mark_h * k) / 600.0   # px per local unit
    tx = size / 2 - (MW / 2) * sc
    ty = (size / 2 if mark_cy is None else mark_cy * k) - 338 * sc
    if with_bg:
        base = gradient(big, "#123840", "#050b0f")   # deep teal night
        # soft vignette
        yy, xx = np.mgrid[0:big, 0:big].astype(np.float32) / (big - 1)
        v = np.clip(((xx - .5) ** 2 + (yy - .45) ** 2) * 1.6, 0, 1)[..., None]
        arr = np.array(base, np.float32) * (1 - 0.35 * v)
        base = Image.fromarray(arr.astype(np.uint8), "RGB")
    else:
        base = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    img = base.convert("RGBA")
    scene = xf(mark_scene(door, accent), sc * K, tx * K, ty * K)
    if interior:
        d = ImageDraw.Draw(img)
        x0, y0 = (tx + 20 * sc) * K, (ty + 20 * sc) * K
        d.rounded_rectangle([x0, y0, x0 + 337.5 * sc * K, y0 + 600 * sc * K], radius=22 * sc * K, fill=hexrgb("#04080b"))
    if glow:
        gl = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        gd = ImageDraw.Draw(gl)
        cx, cy = (tx + KCX * sc) * K, (ty + KCY * sc) * K
        for rad, al in ((200, 70), (130, 90)):
            gd.ellipse([cx - rad * sc * K, cy - rad * sc * K, cx + rad * sc * K, cy + rad * sc * K], fill=hexrgb(accent) + (al,))
        gl = gl.filter(ImageFilter.GaussianBlur(70 * sc * K / 2))
        # clip glow to door interior so it reads as light inside the door
        mask = Image.new("L", (big, big), 0)
        ImageDraw.Draw(mask).rounded_rectangle([(tx + 20 * sc) * K, (ty + 20 * sc) * K, (tx + 357.5 * sc) * K, (ty + 620 * sc) * K], radius=22 * sc * K, fill=255)
        gl.putalpha(Image.fromarray((np.array(gl.getchannel("A"), np.float32) * (np.array(mask, np.float32) / 255)).astype(np.uint8)))
        img = Image.alpha_composite(img, gl)
        gl = Image.new("RGBA", (big, big), (0, 0, 0, 0))
        gd = ImageDraw.Draw(gl)
        sx_, sy_ = (tx + (SILL["x"] + SILL["w"] / 2) * sc) * K, (ty + (SILL["y"] + 9) * sc) * K
        gd.ellipse([sx_ - 150 * sc * K, sy_ - 22 * sc * K, sx_ + 150 * sc * K, sy_ + 22 * sc * K], fill=hexrgb(accent) + (110,))
        gl = gl.filter(ImageFilter.GaussianBlur(14 * sc * K))
        img = Image.alpha_composite(img, gl)
    draw_scene(img, scene, 1)
    out = img.resize((size, size), Image.LANCZOS)
    return out.convert("RGB") if with_bg else out


def lum(h):
    def ch(v):
        v /= 255
        return v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4
    r, g, b = hexrgb(h)
    return .2126 * ch(r) + .7152 * ch(g) + .0722 * ch(b)


def cr(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + .05) / (lb + .05)


# ---------------------------------------------------------------- lockups
def lockup_scene(color_a, color_b, layout="horizontal", mono=None):
    """returns (w,h,scene). horizontal: mark h=140, wordmark cap height 56, gap 28. stacked: mark h=240, wordmark width ~ 1.2 mark"""
    da, db, wa, wb = (mono, mono, mono, mono) if mono else (TEXT, RED, color_a, color_b)
    pad = 12
    if layout == "horizontal":
        mh = 140.0; s_m = mh / MH; mw = MW * s_m
        wsc = 56.0 / 100.0
        W = pad + mw + 28 + WM_W * wsc + pad
        Hh = mh + 2 * pad
        sc = xf(mark_scene(da, db), s_m, pad, pad)
        sc += xf(wordmark_scene(wa, wb), wsc, pad + mw + 28, pad + (mh - 56) / 2)
        return W, Hh, sc
    mh = 260.0; s_m = mh / MH; mw = MW * s_m
    wsc = 0.62
    ww = WM_W * wsc
    W = max(ww, mw) + 2 * pad + 20
    sc = xf(mark_scene(da, db), s_m, (W - mw) / 2, pad)
    sc += xf(wordmark_scene(wa, wb), wsc, (W - ww) / 2, pad + mh + 26)
    return W, pad + mh + 26 + 100 * wsc + pad, sc


def render_scene_png(path, W, H, scene, scale, bg=None):
    w, h = int(W * scale), int(H * scale)
    img = Image.new("RGBA", (w * SS, h * SS), hexrgb(bg) + (255,) if bg else (0, 0, 0, 0))
    draw_scene(img, xf(scene, scale * SS, 0, 0), 1)
    img.resize((w, h), Image.LANCZOS).save(path)


def main():
    B = lambda n: os.path.join(HERE, n)
    wr = lambda p, s: open(p, "w").write(s)
    # --- SVGs
    wr(B("logo-mark.svg"), svg_doc(MW, MH, mark_scene(), "ROOM 12 logo mark"))
    wr(B("wordmark.svg"), svg_doc(WM_W, 100, wordmark_scene(), "ROOM 12"))
    for lay, name in (("horizontal", "logo-lockup.svg"), ("stacked", "logo-lockup-stacked.svg")):
        W, Hh, sc = lockup_scene(TEXT, RED, lay)
        wr(B(name), svg_doc(W, Hh, sc, "ROOM 12"))
    for nm, col in (("white", "#ffffff"), ("black", "#000000")):
        wr(B(f"logo-mark-mono-{nm}.svg"), svg_doc(MW, MH, mark_scene(col, col), "ROOM 12 logo mark"))
        wr(B(f"wordmark-mono-{nm}.svg"), svg_doc(WM_W, 100, wordmark_scene(col, col), "ROOM 12"))
        W, Hh, sc = lockup_scene(col, col, "horizontal", mono=col)
        wr(B(f"logo-lockup-mono-{nm}.svg"), svg_doc(W, Hh, sc, "ROOM 12"))
    # icon.svg (reference, flat approximation of the PNG: no blur glow)
    k = 600 / 600.0
    sc = xf(mark_scene(), 1.0, 512 - MW / 2, 512 - 338)
    wr(B("app-icon-reference.svg"),
       f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024"><defs><linearGradient id="g" x1="0" y1="0" x2=".15" y2="1"><stop offset="0" stop-color="#123840"/><stop offset="1" stop-color="#050b0f"/></linearGradient></defs>'
       f'<rect width="1024" height="1024" fill="url(#g)"/><rect x="{f(512 - MW/2 + 20)}" y="194" width="337.5" height="600" rx="22" fill="#04080b"/>{svg_elems(sc)}</svg>\n')
    # --- PNG icon etc.
    ic = icon_art(1024)
    ic.save(os.path.join(IMG, "icon.png"))
    assert ic.mode == "RGB"
    # splash: transparent, mark only, door in text colour (splash bg #0b0b0e supplied by plugin)
    icon_art(1024, mark_h=740, with_bg=False, glow=False, interior=False).save(os.path.join(IMG, "splash-icon.png"))
    # favicon 48: bg + big mark
    icon_art(256, mark_h=700).resize((48, 48), Image.LANCZOS).save(os.path.join(IMG, "favicon.png"))
    # android adaptive: foreground (safe zone 66% of 512 -> mark 300 tall of 512 => 600 of 1024 ok), background, monochrome
    icon_art(1024, mark_h=560, with_bg=False, glow=False, interior=False).resize((512, 512), Image.LANCZOS).save(os.path.join(IMG, "android-icon-foreground.png"))
    gradient(512, "#123840", "#050b0f").convert("RGBA").save(os.path.join(IMG, "android-icon-background.png"))
    mono = icon_art(1024, mark_h=520, with_bg=False, glow=False, interior=False, door="#ffffff", accent="#ffffff").resize((432, 432), Image.LANCZOS)
    mono.save(os.path.join(IMG, "android-icon-monochrome.png"))
    # --- previews
    for s in (1024, 180, 120, 87, 60, 29):
        ic.resize((s, s), Image.LANCZOS).save(os.path.join(PREV, f"icon-{s}.png"))
    # downscale from vector at small sizes (cleaner than resizing the 1024 PNG)
    for s in (180, 60, 29):
        icon_art(s).save(os.path.join(PREV, f"icon-{s}-native.png"))
    # contact sheet on #0b0b0e with rounded-corner simulation
    sheet = Image.new("RGB", (1100, 560), hexrgb(BG))
    x = 20
    for s in (256, 180, 120, 87, 60, 29):
        t = icon_art(s) if s < 200 else ic.resize((s, s), Image.LANCZOS)
        m = Image.new("L", (s * 4, s * 4), 0)
        ImageDraw.Draw(m).rounded_rectangle([0, 0, s * 4 - 1, s * 4 - 1], radius=int(s * 4 * .2237), fill=255)
        t = t.convert("RGBA"); t.putalpha(m.resize((s, s), Image.LANCZOS))
        sheet.paste(t, (x, 20), t); x += s + 20
    W, Hh, sc = lockup_scene(TEXT, RED, "horizontal")
    render_scene_png(os.path.join(PREV, "lockup-horizontal.png"), W, Hh, sc, 3, BG)
    W, Hh, sc = lockup_scene(TEXT, RED, "stacked")
    render_scene_png(os.path.join(PREV, "lockup-stacked.png"), W, Hh, sc, 2, BG)
    render_scene_png(os.path.join(PREV, "wordmark.png"), WM_W, 100, wordmark_scene(), 2, BG)
    render_scene_png(os.path.join(PREV, "mark-mono-white.png"), MW, MH, mark_scene("#ffffff", "#ffffff"), 0.6, BG)
    render_scene_png(os.path.join(PREV, "mark-mono-black.png"), MW, MH, mark_scene("#000000", "#000000"), 0.6, "#f3f0ee")
    # --- TS geometry
    geo = {
        "MARK_VIEWBOX": [MW, MH], "DOOR": DOOR, "KNOB": KNOB, "SILL": SILL, "KEY": dict(cx=KCX, cy=KCY, r=KR, slot="M" + " L".join(f"{f(x)} {f(y)}" for x, y in SLOT) + " Z"),
        "ARC_W": ARC_W,
        "ARCS": [("M%s %s A%s %s 0 0 1 %s %s" % (f(a[0][0]), f(a[0][1]), f(ARC_R), f(ARC_R), f(a[-1][0]), f(a[-1][1])))
                 for a in (arc_pts(KCX, KCY, ARC_R, a0, a1, 1) for a0, a1 in ARCS)],
        "WORDMARK_SIZE": [WM_W, 100], "WORD_SW": SW,
        "WORD_A": ["M" + " L".join(f"{f(x)} {f(y)}" for x, y in p) for g, p in WM_STROKES if g == "a"],
        "WORD_B": ["M" + " L".join(f"{f(x)} {f(y)}" for x, y in p) for g, p in WM_STROKES if g == "b"],
    }
    body = "// GENERATED by native/assets/brand/build_icons.py - do not edit by hand.\n"
    for kx, v in geo.items():
        body += f"export const {kx} = {json.dumps(v, separators=(',', ':'))} as const;\n"
    wr(GEO, body)
    # --- contrast report
    print("contrast door/bg:", round(cr(TEXT, "#04080b"), 2), " red keyhole/interior:", round(cr(RED, "#04080b"), 2),
          " door/bg-top:", round(cr(TEXT, "#123840"), 2), " red/bg-top:", round(cr(RED, "#123840"), 2),
          " red/#0b0b0e:", round(cr(RED, BG), 2))
    print("mono white on #0b0b0e:", round(cr("#ffffff", BG), 2))


if __name__ == "__main__":
    main()
