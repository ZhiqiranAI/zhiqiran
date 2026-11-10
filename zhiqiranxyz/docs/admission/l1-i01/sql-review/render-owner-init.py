"""Render the reviewed single-transaction SQL from the pinned Git objects."""

from hashlib import sha256
from pathlib import Path
import re
import subprocess
import sys


REVIEW = Path(__file__).resolve().parent
CANDIDATE = "039cd7331af6616e2c1eb9e3745164743489be14"
SOURCE = "zhiqiranxyz/apps/learn/db/initialization"
MARKER = "-- @PINNED_LEARN_DDL@"
TRANSACTION = re.compile(r"^(BEGIN|COMMIT);$\n?", re.MULTILINE)


def render():
    manifest = [row.split() for row in (REVIEW / "candidate-sql.sha256").read_text().splitlines()]
    names = [name for _, name in manifest]
    if (len(names) != 17 or names[-1] != "permissions.sql"
            or any(not name.startswith(f"{i:03}-") or not name.endswith(".sql")
                   for i, name in enumerate(names[:-1], 1))):
        raise ValueError("unexpected candidate SQL manifest")

    statements = []
    for expected, name in manifest:
        original = subprocess.check_output(
            ["git", "-C", str(REVIEW), "show", f"{CANDIDATE}:{SOURCE}/{name}"]
        )
        if sha256(original).hexdigest() != expected:
            raise ValueError(f"candidate digest mismatch: {name}")
        if name == "permissions.sql":
            continue
        sql = original.decode("utf-8")
        expected_transactions = ["BEGIN", "COMMIT"] * (4 if name.startswith("015-") else 1)
        if TRANSACTION.findall(sql) != expected_transactions:
            raise ValueError(f"unexpected transaction structure: {name}")
        statements.append(f"-- {name}\n{TRANSACTION.sub('', sql)}")

    entry = (REVIEW / "01-initialize.sql").read_text()
    if entry.count(MARKER) != 1:
        raise ValueError("expected exactly one DDL insertion marker")
    return entry.replace(MARKER, "\n".join(statements))


if __name__ == "__main__":
    sys.stdout.write(render())
