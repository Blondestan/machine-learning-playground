#!/usr/bin/env python3
"""Print the store's address from the file that `wrangler deploy` writes, as a GitHub Actions output."""

import json
import re
import sys
from pathlib import Path

WORKERS_ADDRESS = re.compile(r"https://[a-z0-9-]+(\.[a-z0-9-]+)*\.workers\.dev")


def store_address(output):
    """The workers.dev address of the last deployment. Anything else must not reach the page's security policy."""
    entries = [json.loads(line) for line in output.splitlines() if line.strip()]
    targets = [target for entry in entries if entry.get("type") == "deploy" for target in entry.get("targets") or []]
    addresses = [target for target in targets if WORKERS_ADDRESS.fullmatch(target)]
    if not addresses:
        raise ValueError("wrangler reported no workers.dev address")
    return addresses[-1]


if __name__ == "__main__":
    print(f"address={store_address(Path(sys.argv[1]).read_text(encoding='utf-8'))}")
