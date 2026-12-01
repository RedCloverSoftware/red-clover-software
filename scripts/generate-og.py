"""Authoring utility for the core Open Graph PNGs. Requires Pillow locally."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FONT = ROOT / 'scripts' / 'fonts' / 'archivo-variable-source.ttf'
DEST = ROOT / 'apps' / 'site' / 'public'
INK = (22, 16, 26)
PAPER = (240, 235, 225)
STOPS = [(96,19,80), (216,83,143), (240,98,58), (244,181,68)]
TITLES = {
    'og-default.png': 'RED CLOVER\nSOFTWARE',
    'og-about.png': 'SMALL ON\nPURPOSE',
    'og-work.png': 'THE WORK',
    'og-contact.png': 'GET IN TOUCH',
    'og-blog.png': 'FIELD NOTES',
    'og-small-business.png': 'YOUR WEBSITE\nSORTED',
    'og-services.png': 'SERVICES',
}


def face(size, width=62):
    font = ImageFont.truetype(str(FONT), size)
    axes = font.get_variation_axes()
    values = []
    for axis in axes:
        name = axis['name'].decode() if isinstance(axis['name'], bytes) else axis['name']
        values.append(900 if 'weight' in name.lower() else width if 'width' in name.lower() else axis['default'])
    font.set_variation_by_axes(values)
    return font


def make(filename, title):
    image = Image.new('RGB', (1200, 630), PAPER)
    draw = ImageDraw.Draw(image)
    lines = title.split('\n')
    size = 150
    while True:
        title_font = face(size)
        if all(draw.textbbox((0, 0), line, font=title_font)[2] <= 1070 for line in lines):
            break
        size -= 4
    y = 116
    for line in lines:
        draw.text((64, y), line, font=title_font, fill=INK, stroke_width=0)
        y += size * .9
    draw.text((64, 516), 'RED CLOVER', font=face(53, 125), fill=INK)
    draw.text((64, 582), 'SOFTWARE  /  NOVA SCOTIA', font=face(22, 110), fill=INK)
    for x in range(1200):
        t = x / 1199 * 3
        i = min(2, int(t))
        f = t - i
        colour = tuple(round(STOPS[i][j] * (1-f) + STOPS[i+1][j] * f) for j in range(3))
        draw.line((x, 624, x, 629), fill=colour)
    image.save(DEST / filename, optimize=True)


if __name__ == '__main__':
    for filename, title in TITLES.items():
        make(filename, title)
