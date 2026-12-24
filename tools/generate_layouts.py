#!/usr/bin/env python3
"""Generate the scenery layouts that surround the field.

Each season gets a few layouts, and the page picks one at random on each visit.
Run this after changing a recipe, and commit the JSON it writes.
"""

import argparse
import json
import math
import random
import sys
from pathlib import Path

OUTPUT = Path(__file__).resolve().parent.parent / "src" / "world" / "layouts.json"
LAYOUTS_PER_SEASON = 3
FIELD_HALF_WIDTH = 6.6
FRONT_EDGE = 9.5
BACK_EDGE = -17.0
SIDE_EDGE = 16.5
TALL_FRONT_LIMIT = 3.0
ATTEMPTS = 400

# kind: (count, radius, tall). Tall scenery stays off the front, where it would hide the field.
RECIPES = {
    "spring": {
        "landmarks": ["windmill", "cottage"],
        "props": {
            "tulipRow": (12, 1.7, False),
            "blossomTree": (13, 1.6, True),
            "daisyPatch": (22, 1.0, False),
            "bush": (12, 0.9, False),
        },
    },
    "summer": {
        "landmarks": ["lighthouse", "galleon"],
        "props": {
            "palmIsland": (9, 2.6, True),
            "rockStack": (10, 1.1, False),
            "barrel": (8, 0.7, False),
        },
    },
    "autumn": {
        "landmarks": ["barn", "cart"],
        "props": {
            "vineRow": (11, 2.0, False),
            "mapleTree": (13, 1.6, True),
            "pumpkinPatch": (16, 1.2, False),
            "hayBale": (7, 1.0, False),
        },
    },
    "winter": {
        "landmarks": ["cabin", "grandTree"],
        "props": {
            "mountain": (5, 4.0, True),
            "snowPine": (24, 1.3, True),
            "giftPile": (7, 0.9, False),
            "snowdrift": (12, 1.2, False),
            "lamp": (5, 0.6, False),
        },
    },
}
LANDMARK_RADIUS = 3.2


def between(rng, low, high):
    return low + (high - low) * rng.random()


def is_clear(x, z, radius, placed):
    """True when a circle misses the field and everything already placed."""
    if abs(x) < FIELD_HALF_WIDTH + radius and -FIELD_HALF_WIDTH - 1.4 - radius < z < FIELD_HALF_WIDTH + radius:
        return False
    return all(math.hypot(x - px, z - pz) >= radius + pr for px, pz, pr in placed)


def place(rng, radius, tall, kind, placed):
    """Find a free spot, or return None when the scene is full."""
    front = TALL_FRONT_LIMIT if tall else FRONT_EDGE
    # Mountains form the horizon.
    back, front = (BACK_EDGE - 9, BACK_EDGE - 4) if kind == "mountain" else (BACK_EDGE, front)
    for _ in range(ATTEMPTS):
        x = between(rng, -SIDE_EDGE, SIDE_EDGE)
        z = between(rng, back, front)
        if is_clear(x, z, radius, placed):
            return x, z
    return None


def generate_layout(season, number):
    rng = random.Random(f"{season}-{number}")
    recipe = RECIPES[season]
    placed = []
    items = []

    side = -1 if number % 2 else 1
    for landmark in recipe["landmarks"]:
        x = side * between(rng, 10.2, 11.6)
        z = between(rng, -8.5, -5.0)
        placed.append((x, z, LANDMARK_RADIUS))
        items.append([landmark, round(x, 2), round(z, 2), round(-side * 0.45, 2), 1.0])
        side = -side

    for kind, (count, radius, tall) in recipe["props"].items():
        for _ in range(count):
            spot = place(rng, radius, tall, kind, placed)
            if spot is None:
                break
            placed.append((*spot, radius))
            turn = between(rng, -0.35, 0.35) if kind in ("tulipRow", "vineRow") else between(rng, 0, math.tau)
            items.append([kind, round(spot[0], 2), round(spot[1], 2), round(turn, 2), round(between(rng, 0.8, 1.2), 2)])
    return items


def render():
    layouts = {season: [generate_layout(season, n) for n in range(LAYOUTS_PER_SEASON)] for season in RECIPES}
    return json.dumps(layouts, separators=(",", ":")) + "\n"


def main(arguments=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="fail when the committed layouts are out of date")
    options = parser.parse_args(arguments)

    content = render()
    if options.check:
        if OUTPUT.exists() and OUTPUT.read_text(encoding="utf-8") == content:
            return 0
        print("layouts.json is out of date. Run: npm run generate", file=sys.stderr)
        return 1
    OUTPUT.write_text(content, encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
