import math
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools"))

import generate_layouts as layouts  # noqa: E402


class GenerateLayoutsTest(unittest.TestCase):
    def every_layout(self):
        for season in layouts.RECIPES:
            for number in range(layouts.LAYOUTS_PER_SEASON):
                with self.subTest(season=season, number=number):
                    yield season, layouts.generate_layout(season, number)

    def test_output_is_repeatable(self):
        self.assertEqual(layouts.render(), layouts.render())

    def test_committed_file_is_up_to_date(self):
        self.assertEqual(layouts.main(["--check"]), 0)

    def test_nothing_stands_on_the_field(self):
        for _, items in self.every_layout():
            for kind, x, z, _, _ in items:
                on_field = abs(x) < layouts.FIELD_HALF_WIDTH and abs(z) < layouts.FIELD_HALF_WIDTH
                self.assertFalse(on_field, kind)

    def test_every_layout_has_all_its_scenery_kinds(self):
        for season, items in self.every_layout():
            recipe = layouts.RECIPES[season]
            self.assertEqual({item[0] for item in items}, set(recipe["landmarks"]) | set(recipe["props"]))

    def test_props_do_not_overlap(self):
        for season, items in self.every_layout():
            recipe = layouts.RECIPES[season]["props"]
            circles = [(x, z, recipe[k][1] if k in recipe else layouts.LANDMARK_RADIUS) for k, x, z, _, _ in items]
            for i, (ax, az, ar) in enumerate(circles):
                for bx, bz, br in circles[i + 1 :]:
                    self.assertGreaterEqual(math.hypot(ax - bx, az - bz) + 0.02, ar + br)


if __name__ == "__main__":
    unittest.main()
