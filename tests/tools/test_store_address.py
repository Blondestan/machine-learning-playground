import json
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools"))

from store_address import store_address  # noqa: E402

ADDRESS = "https://machine-learning-playground-store.example.workers.dev"


def output(*targets):
    lines = [{"type": "wrangler-session"}, {"type": "deploy", "targets": list(targets)}]
    return "\n".join(map(json.dumps, lines)) + "\n"


class StoreAddressTest(unittest.TestCase):
    def test_finds_the_address(self):
        self.assertEqual(store_address(output("schedule: * * * * *", ADDRESS)), ADDRESS)

    def test_refuses_anything_that_could_loosen_the_policy(self):
        for target in (ADDRESS + "; script-src *", ADDRESS + "\nx=y", "https://evil.example", "http://a.workers.dev"):
            with self.subTest(target=target), self.assertRaises(ValueError):
                store_address(output(target))

    def test_refuses_an_empty_report(self):
        with self.assertRaises(ValueError):
            store_address("")


if __name__ == "__main__":
    unittest.main()
