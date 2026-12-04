#!/usr/bin/env python3
"""The 5 Connect IQ Store screenshots (500x500): app screens inside a generic watch, with a caption.

Usage: mockups.py OUT_DIR [BACKGROUND]     backgrounds: tomato (default), cream
    -> OUT_DIR/shot_<n>_<name>.jpg (under 150 KB each, the store's limit)

The watch is drawn here in the shape of the Forerunner 165 (the app's own watch: bezel with the buttons'
names, slate case, five buttons, strap), not copied from a picture of it, and carries no logo. The screens come from:
  - design/tools/screens.py (run here into a temporary folder): the styles, with or without a task, and the
    statistics;
  - design/store/screens/screen_7_tasks.png and screen_9_finish.png: simulator captures with the server's
    demo tasks.
Captions are English. Garmin suggests one image per language when an image carries text.
"""
import math, os, subprocess, sys, tempfile
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # the repository
S = 1000                      # drawn at 2x, saved at 500
FONT = f"{ROOT}/garmin/tools/fonts/Outfit-VF.ttf"
TASK = "Write the Q4 report"  # one of the server's demo tasks, as in the captures


# Backgrounds: a base colour, soft lights (x, y, radius, colour, alpha) and how strong the grain is.
BACKGROUNDS = {
    # deep red, a warm light behind the watch, a touch of orange at the top right
    "tomato": ((40, 6, 8), ((500, 650, 420, (200, 40, 30), 255), (160, 120, 300, (120, 20, 30), 200),
                            (880, 200, 260, (230, 110, 40), 140)), 4),
    # warm paper, a peach glow behind the watch (dark caption)
    "cream": ((244, 236, 226), ((500, 680, 420, (255, 190, 160), 200), (120, 120, 300, (255, 225, 200), 200)), 6),
}
BG = "tomato"


def background():
    """The chosen background (BG), with a faint grain so it doesn't look like a flat digital gradient."""
    base, lights, grain = BACKGROUNDS[BG]
    img = Image.new("RGBA", (S, S), base + (255,))
    lay = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    g = ImageDraw.Draw(lay)
    for x, y, r, col, a in lights:
        g.ellipse((x - r, y - r, x + r, y + r), fill=col + (a,))
    img.alpha_composite(lay.filter(ImageFilter.GaussianBlur(S * 0.16)))
    noise = Image.effect_noise((S, S), 40).point(lambda v: 128 + (v - 128) // grain)
    img.alpha_composite(Image.merge("RGBA", (noise, noise, noise, Image.new("L", (S, S), 18))))
    return img


def round_face(path, d):
    face = Image.open(path).convert("RGBA").resize((d, d), Image.LANCZOS)
    m = Image.new("L", (d, d), 0)
    ImageDraw.Draw(m).ellipse((0, 0, d - 1, d - 1), fill=255)
    face.putalpha(m)
    return face


def rotated_rect(g, cx, cy, w, h, deg, fill, r=0.3):
    """A rounded rectangle of w (along the radius) by h, centred at (cx, cy) and turned to `deg`."""
    n = 6
    a = math.radians(deg)
    ca, sa = math.cos(a), math.sin(a)
    rr = min(w, h) * r
    pts = []
    for sx, sy, start in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        ox, oy = sx * (w / 2 - rr), sy * (h / 2 - rr)
        for i in range(n + 1):
            t = math.radians(start + 90 * i / n)
            x, y = ox + rr * math.cos(t), oy + rr * math.sin(t)
            pts.append((cx + x * ca + y * sa, cy - x * sa + y * ca))
    g.polygon(pts, fill=fill)


def bezel_label(img, c, cy, r, deg, s, size):
    """Small light-grey text printed on the bezel, centred at `deg`, reading along the circle."""
    f = ImageFont.truetype(f"{ROOT}/garmin/tools/fonts/Outfit-VF.ttf", size)
    f.set_variation_by_name("SemiBold")
    w = int(f.getlength(s)) + 8
    t = Image.new("RGBA", (w, size * 2), (0, 0, 0, 0))
    ImageDraw.Draw(t).text((w / 2, size), s, font=f, fill=(150, 150, 150, 255), anchor="mm")
    upright = deg - 90 if 0 <= deg % 360 <= 180 else deg + 90  # top half reads outward, bottom inward
    t = t.rotate(upright, resample=Image.BICUBIC, expand=True)
    x = c + r * math.cos(math.radians(deg))
    y = cy - r * math.sin(math.radians(deg))
    img.alpha_composite(t, (int(x - t.width / 2), int(y - t.height / 2)))


def watch(face_path, d):
    """A watch shaped like the Forerunner 165 (no logo), strap included, as RGBA; face of diameter d centred.
    Proportions from the simulator's device profile: black bezel to 1.18x the screen's radius, a slate case
    ring to 1.32x, buttons at about 150, 180, 210 degrees (LIGHT, UP, DOWN) and 30, 330 (START, BACK)."""
    r = d / 2
    rb, rc = r * 1.18, r * 1.32                     # bezel, case
    pad = int(r * 0.12)                             # room for the buttons
    strap_len = int(d * 1.1)
    wd = int(2 * rc + 2 * pad)
    hd = wd + 2 * strap_len
    img = Image.new("RGBA", (wd, hd), (0, 0, 0, 0))
    g = ImageDraw.Draw(img)
    c, cy = wd / 2, hd / 2
    # strap: dark grey silicone, narrowing from the lugs, with two grooves near the case
    sw = d * 0.56
    for sgn in (-1, 1):
        far = 0 if sgn < 0 else hd
        lug = cy + sgn * rc * 0.80
        neck = cy + sgn * (rc + r * 0.35)
        g.polygon([(c - sw * 0.78, lug), (c + sw * 0.78, lug), (c + sw / 2, neck), (c + sw / 2, far),
                   (c - sw / 2, far), (c - sw / 2, neck)], fill=(38, 39, 41, 255))
        g.rectangle((c - sw / 2 + 7, min(neck, far), c + sw / 2 - 7, max(neck, far)), fill=(44, 45, 47, 255))
        for k in (0.55, 0.68):
            y = cy + sgn * (rc + r * k)
            g.line((c - sw / 2 + 10, y, c + sw / 2 - 10, y), fill=(30, 31, 33, 255), width=max(2, int(r * 0.02)))
    # buttons, under the case's edge
    for deg, big in ((150, False), (180, False), (210, False), (30, True), (330, False)):
        x = c + (rc + pad * 0.25) * math.cos(math.radians(deg))
        y = cy - (rc + pad * 0.25) * math.sin(math.radians(deg))
        rotated_rect(g, x, y, pad * 1.3, r * (0.30 if big else 0.22), deg, (30, 31, 33, 255))
        rotated_rect(g, x, y, pad * 1.1, r * (0.26 if big else 0.18), deg, (52, 53, 56, 255))
    # case ring: slate, lighter at the top left
    for i in range(int(rc), int(rb), -1):
        k = (i - rb) / (rc - rb)
        v = int(40 + 16 * math.sin(math.pi * k))
        g.ellipse((c - i, cy - i, c + i, cy + i), fill=(v, v + 1, v + 3, 255))
    g.ellipse((c - rc, cy - rc, c + rc, cy + rc), outline=(36, 37, 39, 255), width=3)
    shine = Image.new("L", img.size, 0)
    ImageDraw.Draw(shine).ellipse((c - rc * 1.3, cy - rc * 1.4, c + rc * 0.3, cy + rc * 0.1), fill=40)
    ring = Image.new("L", img.size, 0)
    ImageDraw.Draw(ring).ellipse((c - rc, cy - rc, c + rc, cy + rc), fill=255)
    ImageDraw.Draw(ring).ellipse((c - rb, cy - rb, c + rb, cy + rb), fill=0)
    hl = Image.new("RGBA", img.size, (255, 255, 255, 0))
    hl.putalpha(ImageChops.multiply(ring, shine.filter(ImageFilter.GaussianBlur(r * 0.2))))
    img.alpha_composite(hl)
    # bezel: black, with the buttons' names
    g.ellipse((c - rb, cy - rb, c + rb, cy + rb), fill=(10, 10, 11, 255))
    size = max(9, int(r * 0.052))
    for deg, s in ((150, "LIGHT"), (180, "UP"), (210, "DOWN"), (30, "START"), (330, "BACK")):
        bezel_label(img, c, cy, (r + rb) / 2, deg, s, size)
    img.alpha_composite(round_face(face_path, d), (int(c - r), int(cy - r)))
    # glass reflection, upper left
    sweep = Image.new("L", img.size, 0)
    ImageDraw.Draw(sweep).ellipse((c - rb * 1.6, cy - rb * 2.1, c + rb * 0.8, cy - rb * 0.1), fill=22)
    sweep = sweep.filter(ImageFilter.GaussianBlur(r * 0.08))
    glass = Image.new("L", img.size, 0)
    ImageDraw.Draw(glass).ellipse((c - rb, cy - rb, c + rb, cy + rb), fill=255)
    hl = Image.new("RGBA", img.size, (255, 255, 255, 0))
    hl.putalpha(ImageChops.multiply(glass, sweep))
    img.alpha_composite(hl)
    return img


def place(canvas, img, cx, cy, dim=1.0):
    """Centres img at (cx, cy) with a soft shadow; dim < 1 darkens it (watches at the back)."""
    if dim < 1:
        a = img.split()[3]
        img = img.convert("RGB").point(lambda v: int(v * dim)).convert("RGBA")
        img.putalpha(a)
    x, y = int(cx - img.width / 2), int(cy - img.height / 2)
    sh = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    blk = Image.new("RGBA", img.size, (0, 0, 0, 255))
    blk.putalpha(img.split()[3].point(lambda v: v * 180 // 255))
    sh.alpha_composite(blk, (x, y + 14))
    canvas.alpha_composite(sh.filter(ImageFilter.GaussianBlur(26)))
    canvas.alpha_composite(img, (x, y))


def caption(canvas, bg, s):
    """The caption at the top; the background shows a little over the strap behind it (never over the watch).
    Dark text on a light background, light text otherwise."""
    fade = Image.new("L", (1, S), 0)
    for y in range(195):                       # light behind the words, gone before the top of the case
        fade.putpixel((0, y), 150 if y < 140 else int(150 * (1 - (y - 140) / 55)))
    top = bg.copy()
    top.putalpha(fade.resize((S, S)))
    canvas.alpha_composite(top)
    light = sum(bg.resize((1, 1)).getpixel((0, 0))[:3]) > 3 * 150
    f = ImageFont.truetype(FONT, 62)
    f.set_variation_by_name("SemiBold")
    ImageDraw.Draw(canvas).text((S // 2, 112), s, font=f, fill=(40, 24, 20, 255) if light else (250, 244, 236, 255),
                                anchor="mm")


def single(face_path, text):
    bg = background()
    canvas = bg.copy()
    place(canvas, watch(face_path, 620), S // 2, 610)
    caption(canvas, bg, text)
    return canvas


def trio(front, left, right, text):
    bg = background()
    canvas = bg.copy()
    place(canvas, watch(left, 400), 175, 650, 0.6)
    place(canvas, watch(right, 400), S - 175, 650, 0.6)
    place(canvas, watch(front, 450), S // 2, 625)
    caption(canvas, bg, text)
    return canvas


def main():
    global BG
    OUT = sys.argv[1]
    if len(sys.argv) > 2:
        BG = sys.argv[2]
    with tempfile.TemporaryDirectory() as tmp:
        plain, task = f"{tmp}/plain", f"{tmp}/task"
        screens = f"{ROOT}/design/tools/screens.py"
        subprocess.run([sys.executable, screens, plain], check=True, stdout=subprocess.DEVNULL)
        subprocess.run([sys.executable, screens, task, TASK], check=True, stdout=subprocess.DEVNULL)
        captures = f"{ROOT}/design/store/screens"
        shots = [
            ("task", single(f"{task}/screen_1_ember.png", "Focus on today's Todoist task")),
            ("styles", trio(f"{plain}/screen_4_liquid.png", f"{plain}/screen_2_drain.png",
                            f"{plain}/screen_5_classic.png", "5 styles to pick from")),
            ("tasks", single(f"{captures}/screen_7_tasks.png", "Pick a task when you start")),
            ("finish", single(f"{captures}/screen_9_finish.png", "See the real time, then tick it off")),
            ("stats", single(f"{plain}/screen_6_stats.png", "Daily goal, streak, the last 7 days")),
        ]
        os.makedirs(OUT, exist_ok=True)
        for n, (name, img) in enumerate(shots, 1):
            path = f"{OUT}/shot_{n}_{name}.jpg"
            # JPEG: the store takes images under 150 KB, and a PNG of these gradients is about 150-190 KB.
            # Quality 95 with full colour detail (no chroma subsampling) keeps the red and gold text sharp.
            img.convert("RGB").resize((500, 500), Image.LANCZOS).save(path, "JPEG", quality=95, subsampling=0,
                                                                        optimize=True, progressive=True)
            print("wrote", path)


if __name__ == "__main__":
    main()
