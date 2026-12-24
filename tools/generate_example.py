#!/usr/bin/env python3
"""Make up the example crowd that the page shows until enough visitors have added numbers."""

import argparse
import json
import random
import sys
from pathlib import Path

OUTPUT = Path(__file__).resolve().parent.parent / "src" / "data" / "example.json"
SEED = "example crowd"

# people, average height, height spread, average weight, weight spread
CROWDS = [(26, 163, 5, 60, 5), (24, 178, 5, 77, 6), (12, 190, 4, 96, 6)]
KILOGRAMS_PER_CENTIMETRE = 0.55
ODD_PEOPLE = [(158, 118), (194, 58), (171, 131)]

DAYS = 24
WALKS_PER_DAY = 4
AVERAGE_MINUTES = 42
MINUTES_SPREAD = 11
# days ago, minutes
ODD_WALKS = [(6, 205), (2, 168)]


def make_people(rng):
    people = []
    for count, height, height_spread, weight, weight_spread in CROWDS:
        for _ in range(count):
            taller = rng.gauss(0, height_spread)
            heavier = taller * KILOGRAMS_PER_CENTIMETRE + rng.gauss(0, weight_spread)
            people.append([round(height + taller), round(weight + heavier)])
    return sorted(people + [list(person) for person in ODD_PEOPLE])


def make_walks(rng):
    walks = [
        [age, max(5, round(rng.gauss(AVERAGE_MINUTES, MINUTES_SPREAD)))]
        for age in range(DAYS)
        for _ in range(WALKS_PER_DAY)
    ]
    return sorted(walks + [list(walk) for walk in ODD_WALKS])


def render():
    rng = random.Random(SEED)
    return json.dumps({"people": make_people(rng), "walks": make_walks(rng)}, separators=(",", ":")) + "\n"


def main(arguments=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="fail when the committed file is out of date")
    options = parser.parse_args(arguments)

    content = render()
    if options.check:
        if OUTPUT.exists() and OUTPUT.read_text(encoding="utf-8") == content:
            return 0
        print("example.json is out of date. Run: npm run generate", file=sys.stderr)
        return 1
    OUTPUT.write_text(content, encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
