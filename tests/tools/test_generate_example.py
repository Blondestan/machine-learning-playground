import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools"))

import generate_example as example  # noqa: E402


class GenerateExampleTest(unittest.TestCase):
    def test_committed_file_is_up_to_date(self):
        self.assertEqual(example.main(["--check"]), 0)

    def test_numbers_are_ones_a_visitor_could_enter(self):
        crowd = json.loads(example.render())
        for height, weight in crowd["people"]:
            self.assertTrue(120 <= height <= 220 and 30 <= weight <= 250, (height, weight))
        for age, minutes in crowd["walks"]:
            self.assertTrue(0 <= age < 30 and 0 <= minutes <= 600, (age, minutes))


if __name__ == "__main__":
    unittest.main()
