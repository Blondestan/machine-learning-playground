#!/usr/bin/env python3
"""List the time zones south of the equator, so the page can tell the visitor's hemisphere.

Reads the tz database that Linux and macOS ship. Run it again when time zones are added.
"""

import json
import re
from pathlib import Path

ZONEINFO = Path("/usr/share/zoneinfo")
OUTPUT = Path(__file__).resolve().parent.parent / "src" / "southern-zones.json"


def southern_zones(zone_table, compiled_rules):
    """Zones with a southern latitude, plus the older names that browsers may still report."""
    rows = [line.split("\t") for line in zone_table.splitlines() if line and not line.startswith("#")]
    south = {name: re.match(r"[+-]", coordinates).group() == "-" for _, coordinates, name, *_ in rows}
    for line in compiled_rules.splitlines():
        if line.startswith("L "):
            _, target, alias = line.split()
            south.setdefault(alias, south.get(target, False))
    return sorted(name for name, is_south in south.items() if is_south)


def main():
    zones = southern_zones(
        (ZONEINFO / "zone.tab").read_text(encoding="utf-8"),
        (ZONEINFO / "tzdata.zi").read_text(encoding="utf-8"),
    )
    OUTPUT.write_text(json.dumps(zones, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
