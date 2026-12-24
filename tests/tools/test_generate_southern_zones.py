import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools"))

from generate_southern_zones import southern_zones  # noqa: E402

ZONE_TABLE = """# comment
AU\t-3352+15113\tAustralia/Sydney\tNew South Wales
HR\t+4548+01558\tEurope/Zagreb
AR\t-3436-05827\tAmerica/Argentina/Buenos_Aires
"""
RULES = "L America/Argentina/Buenos_Aires America/Buenos_Aires\nL Europe/Zagreb Old/Name\n"


class SouthernZonesTest(unittest.TestCase):
    def test_keeps_southern_zones_and_their_old_names(self):
        self.assertEqual(
            southern_zones(ZONE_TABLE, RULES),
            ["America/Argentina/Buenos_Aires", "America/Buenos_Aires", "Australia/Sydney"],
        )


if __name__ == "__main__":
    unittest.main()
