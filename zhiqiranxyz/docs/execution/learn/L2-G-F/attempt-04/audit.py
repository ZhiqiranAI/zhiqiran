"""Verify the frozen F artifacts against the immutable remediation candidate."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

sha, raw_run = sys.argv[1:]
base = "ce623fce59da81e77258177a8eb7c86d59b92095"
root = Path(subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip())
app = root / "zhiqiranxyz/apps/learn"
run = Path(raw_run).resolve()


def check(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def read(name):
    return json.loads((run / (name + ".json")).read_bytes())


receipt, candidate = read("receipt"), read("candidate")
candidate_digest = digest((run / "candidate.json").read_bytes())
check(receipt["sha"] == candidate["sha"] == sha, "Candidate SHA mismatch")
check(receipt["verificationId"] == candidate["verificationId"], "Runner identity mismatch")
check(receipt["candidate"]["sha256"] == candidate_digest, "Candidate manifest digest mismatch")
check(receipt["result"] == "PASS_F_CONTROLLED" and receipt["gateResult"] == "NOT_RUN"
      and receipt["packageComplete"] and receipt["sourceBound"] and not receipt["dirty"]
      and receipt["adapterMode"] == "fixture" and receipt["realCloudCalls"] == 0,
      "Invalid F receipt")
check(all(command["exit"] == 0 for command in receipt["commands"]), "Failed F command")
check(receipt["deployment"]["result"] == "PASS_STATIC_ONLY", "Unexpected deployment status")
check(candidate["scopeDigest"] == receipt["releaseScopeDigest"] and len(candidate["packages"]) == 10,
      "Incorrect release scope")
check(not candidate["approvals"]["formalContent"] and not candidate["approvals"]["formalAudience"],
      "Unexpected formal-content or audience approval")

inputs, source_inputs = read("candidate-inputs"), read("source-inputs")
check(digest(json.dumps(inputs, separators=(",", ":"), ensure_ascii=False).encode()) == candidate["inputDigest"],
      "Candidate inputs manifest digest mismatch")
expected = {entry["file"]: entry["sha256"] for entry in inputs}
for entry in source_inputs:
    file = os.path.relpath(app / entry["file"], root)
    check(expected.setdefault(file, entry["sha256"]) == entry["sha256"], "Runner and candidate input mismatch")
with subprocess.Popen(["git", "-C", root, "cat-file", "--batch"], stdin=subprocess.PIPE,
                      stdout=subprocess.PIPE) as batch:
    for name, wanted in sorted(expected.items()):
        batch.stdin.write(f"{sha}:{name}\n".encode())
        batch.stdin.flush()
        oid, kind, size = batch.stdout.readline().split()
        check(kind == b"blob" and digest(batch.stdout.read(int(size))) == wanted, f"Git input mismatch {name}")
        check(batch.stdout.read(1) == b"\n", f"Corrupt Git blob {oid!r}")
    batch.stdin.close()
    check(batch.wait() == 0, "git cat-file failed")

prefix = "zhiqiranxyz/apps/learn/db/initialization/"
migrations = sorted(name for name in expected if name.startswith(prefix) and name[len(prefix):][:3].isdigit())
check(len(migrations) == 49 and not subprocess.check_output(
    ["git", "-C", root, "diff", "--name-only", base, sha, "--", *migrations[:48]]),
    "Historical migrations changed")

reports = {"learn": "vitest", "tool": "tool-vitest", "www": "www-vitest", "api": "api-vitest", "shared": "shared-vitest"}
counts = {}
test_names = {}
for unit, file in reports.items():
    report = read(file)
    assertions = [row for file in report["testResults"] for row in file["assertionResults"]]
    counts[unit] = len(assertions)
    test_names[unit] = {row["title"] for row in assertions if row["status"] == "passed"}
    check(report["success"] and counts[unit] == report["numPassedTests"] == report["numTotalTests"]
          and all(row["status"] == "passed" for row in assertions), f"Test report invalid for {unit}")
check(counts == receipt["candidate"]["assertions"] == candidate["assertions"], "Report totals mismatch")

new_selectors = {"L20802-EMPTY", "L20802-RETIRE", "L20802-ROLLBACK", "L20802-FIRST-BATCH",
                 "L20802-ORIGINAL", "L20802-ONLINE-PUBLISH", "L20802-JOURNEY"}
learn_selectors = {name.split(" ", 1)[0] for name in test_names["learn"]}
check(new_selectors <= set(receipt["assertions"]) <= learn_selectors, "Missing Learn runner assertion")

assertions = read("assertions")
historical_mappings = [row for group in assertions["coverage"] for row in group["current"]]
check(all(row["tests"] and set(row["tests"]) <= test_names[row["app"]] for row in historical_mappings),
      "Missing historical selector match")
check(all(row["title"] in test_names["learn"] for row in candidate["repair"]["current"]),
      "Missing L2-GF-001 assertions")

for name, proof in candidate["proofs"].items():
    check(digest((run / (name + ".json")).read_bytes()) == proof["sha256"]
          and read(name)["result"] == proof["result"], f"Supplemental proof mismatch {name}")
for unit, files in candidate["builds"].items():
    for entry in files:
        product = root / "zhiqiranxyz/apps" / unit / ".output" / entry["file"]
        check(digest(product.read_bytes()) == entry["sha256"], f"Build mismatch {unit}/{entry['file']}")

print(json.dumps({
    "result": "PASS_F_EVIDENCE_INTEGRITY",
    "sha": sha,
    "verificationId": candidate["verificationId"],
    "candidateSha256": candidate_digest,
    "receiptSha256": digest((run / "receipt.json").read_bytes()),
    "gitInputsVerified": {"candidate": len(inputs), "runner": len(source_inputs)},
    "unchangedHistoricalMigrations": len(migrations) - 1,
    "migration049Sha256": expected[migrations[-1]],
    "candidateTestsPassed": counts,
    "totalTestsPassed": sum(counts.values()),
    "historicalSelectorMappingsVerified": len(historical_mappings),
    "historicalRepairAssertionsVerified": len(candidate["repair"]["current"]),
    "gateFocusedSelectors": sorted(new_selectors),
    "supplementalProofsVerified": len(candidate["proofs"]),
    "localBuildFilesVerified": {unit: len(rows) for unit, rows in candidate["builds"].items()},
    "deployment": receipt["deployment"]["result"],
    "realCloudCalls": receipt["realCloudCalls"],
}, indent=2))
