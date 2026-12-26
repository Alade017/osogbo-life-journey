"""Draw the illustrated ground sheet in the same coordinate space as the playable atlas."""

import json
import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
town = json.loads((ROOT / "src/data/osogbo-town.json").read_text())
geography = json.loads((ROOT / "src/data/osogbo-atlas-geography.json").read_text())
rows = town["grid"]["rows"]
columns, rows_count = len(rows[0]), len(rows)
sample = 48
size = (columns * sample, rows_count * sample)
rng = random.Random(80228)

PAPER = (221, 194, 139)
INK = "#57432c"
DISTRICT_WASHES = {
    "market": "#d1a964",
    "residential": "#adc17c",
    "leisure": "#89a56b",
    "outskirts": "#a5ad71",
    "school": "#bdc68a",
    "transport": "#d4b77b",
}


def point(x, z):
    return (round((x + .5) * sample), round((z + .5) * sample))


def watercolor(color, path, opacity=170, blur=12):
    mask = Image.new("L", size)
    ImageDraw.Draw(mask).polygon(path, fill=opacity)
    image.paste(color, (0, 0), mask.filter(ImageFilter.GaussianBlur(blur)))


def loop(cx, cz, rx, rz, phase, exponent=1):
    coordinates = []
    for step in range(96):
        angle = math.tau * step / 96
        x, z = math.cos(angle), math.sin(angle)
        wobble = 1 + .055 * math.sin(3 * angle + phase) + .035 * math.cos(5 * angle - phase)
        coordinates.append(point(
            cx + rx * math.copysign(abs(x) ** exponent, x) * wobble,
            cz + rz * math.copysign(abs(z) ** exponent, z) * wobble,
        ))
    return coordinates


def river_samples(points):
    result = []
    for i, start in enumerate(points[:-1]):
        previous = points[max(0, i - 1)]
        end = points[i + 1]
        following = points[min(i + 2, len(points) - 1)]
        for step in range(12):
            f = step / 12
            result.append(tuple(
                .5 * ((2 * b) + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f ** 2
                      + (-a + 3 * b - 3 * c + d) * f ** 3)
                for a, b, c, d in zip(previous, start, end, following)
            ))
    return [*result, points[-1]]


# Mottled paper, followed by foliage washes that cover the quieter edges of the sheet.
paper = Image.new("RGB", (240, 144))
for y in range(paper.height):
    for x in range(paper.width):
        edge = min(x, y, paper.width - 1 - x, paper.height - 1 - y)
        variation = 5 * math.sin(x * .11 + math.cos(y * .15)) - 19 * math.exp(-edge / 9)
        paper.putpixel((x, y), tuple(round(c + variation) for c in PAPER))
image = paper.resize(size, Image.Resampling.BICUBIC)
watercolor("#9da05a", loop(19, 12, 23, 12, 2), opacity=189, blur=50)
for x, z, rx, rz in [(0, 6, 3.9, 5.4), (12, 13, 4, 3), (29, 7, 4, 4), (33, 22, 8, 3.2)]:
    watercolor("#78854e", loop(x, z, rx, rz, x), opacity=138, blur=27)

# The atlas uses geographic anchors and illustration spreads shared with the 3D view.
district_loops = []
for i, district in enumerate(town["districts"]):
    shape = geography["districts"][district["id"]]
    curve = loop(shape["x"], shape["z"], shape["width"] * .5, shape["depth"] * .5,
                 i * .83, exponent=.88)
    watercolor(DISTRICT_WASHES[district["theme"]], curve, opacity=204, blur=14)
    district_loops.append(curve)

draw = ImageDraw.Draw(image)
for curve in district_loops:
    closed = curve + curve[:1]
    draw.line(closed, fill="#827347", width=11, joint="curve")
    draw.line(closed, fill="#e6c98c", width=7, joint="curve")
    draw.line(closed, fill=INK, width=2, joint="curve")

river = river_samples(geography["river"])
half_width = geography["riverHalfWidth"]


def river_edge(offset):
    edge = []
    for i, (x, z) in enumerate(river):
        previous = river[max(0, i - 1)]
        following = river[min(i + 1, len(river) - 1)]
        dx, dz = following[0] - previous[0], following[1] - previous[1]
        length = math.hypot(dx, dz)
        width = offset * (1 + .13 * math.sin(i * .07))
        edge.append(point(x - dz / length * width, z + dx / length * width))
    return edge


# Thin ink banks follow the river normal through the grove's tight bends.
for offset, color in [(.13, "#8b925a"), (.035, INK), (0, "#528792"), (-.04, "#76a7ac")]:
    width = half_width + offset
    draw.polygon(river_edge(width) + river_edge(-width)[::-1], fill=color)
for index in range(6, len(river) - 6, 9):
    stroke = [point(x, z) for x, z in river[index:index + 4]]
    draw.line(stroke, fill=rng.choice(["#a5c2b5", "#679aa1"]), width=1)


def open_ground(x, z):
    if not (0 <= x < columns - .5 and 0 <= z < rows_count - .5):
        return False
    if any(math.hypot((x - d["x"]) / d["width"], (z - d["z"]) / d["depth"]) < .52
           for d in geography["districts"].values()):
        return False
    return min(math.hypot(x - rx, z - rz) for rx, rz in river) > .56


def fir(x, z, height):
    tip = z - height
    branch = height * .25
    silhouette = [
        (x, tip), (x + branch * .68, tip + height * .40),
        (x + branch * .42, tip + height * .40), (x + branch, z - height * .24),
        (x + branch * .62, z - height * .25), (x + branch * 1.18, z - .04),
        (x - branch, z - .03), (x - branch * .59, z - height * .25),
        (x - branch, z - height * .24), (x - branch * .44, tip + height * .40),
        (x - branch * .69, tip + height * .40),
    ]
    draw.line([point(x, z - height * .26), point(x + .015, z + .08)], fill=INK, width=3)
    draw.polygon([point(*p) for p in silhouette],
                 fill=rng.choice(["#63784d", "#70845a", "#7c8957"]), outline="#43553b", width=2)
    draw.line([point(x, tip + .06), point(x - branch * .4, z - height * .27)],
              fill="#9ba772", width=2)


for cx, cz, spread in [(1, 5, 2.0), (11, 11, 2.4), (22, 8, 1.5), (31, 8, 2.0),
                       (3, 19, 2.0), (12, 21, 2.1), (22, 20, 2.2), (36, 22, 3.5)]:
    grove = [(rng.gauss(cx, spread), rng.gauss(cz, 1.1)) for _ in range(50)]
    for x, z in sorted(grove, key=lambda item: item[1]):
        if open_ground(x, z):
            fir(x, z, rng.uniform(.34, .77))

for x, z in [(1.0, 1.1), (12.9, 9.6), (21.5, 9.2), (38.5, 8.4), (26.4, 21.7),
             (31.8, 22.7), (38.2, 22.0), (8.4, 22.1), (0.2, 15.0)]:
    if not open_ground(x, z):
        continue
    for dx, dz, span in [(-.56, .12, .82), (.44, .22, .72), (0, 0, .99)]:
        ridge = [point(x + dx - span, z + dz + .24), point(x + dx - span * .49, z + dz - .10),
                 point(x + dx, z + dz - .48), point(x + dx + span * .44, z + dz - .06),
                 point(x + dx + span, z + dz + .24)]
        draw.polygon(ridge, fill="#a3a064")
        draw.line(ridge, fill="#655a3e", width=2, joint="curve")
        draw.line([ridge[2], point(x + dx - .1, z + dz - .18), ridge[0]], fill="#c4bd7d", width=3)

# The coarse grain keeps the painted terrain legible at small screen sizes.
grain = Image.frombytes("L", size, bytes(rng.randrange(122, 135) for _ in range(math.prod(size)))).convert("RGB")
image = Image.blend(image, ImageChops.add(image, grain, scale=1, offset=-128), .22)
image = image.resize((1600, 960), Image.Resampling.LANCZOS)
image.quantize(colors=192).save(ROOT / "public/maps/osogbo_topdown.png", optimize=True)
