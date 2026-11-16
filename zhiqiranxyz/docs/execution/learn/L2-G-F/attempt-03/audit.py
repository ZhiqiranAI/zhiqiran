"""Recheck the frozen local F evidence against the reviewed Git tree."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

SHA = "ce623fce59da81e77258177a8eb7c86d59b92095"
CANDIDATE_DIGEST = "71eca0da840ef4a1e52b72fcd480f92a573ce72dc47312d74749e48986ddb20d"
VERIFICATION_ID = "645d2d78-e862-45e5-8026-aac807bd9d3d"
ROOT = Path(subprocess.check_output([
    "git", "-C", str(Path(__file__).resolve().parent), "rev-parse", "--show-toplevel",
], text=True).strip())
LEARN = ROOT / "zhiqiranxyz/apps/learn"
RUN = Path(sys.argv[1]) if len(sys.argv) > 1 else LEARN / (
    ".artifacts/verify/L2-F08/2026-11-15T15-33-06.992Z-71af5f70-c161-4467-b886-030480369652"
)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def require(condition, detail):
    if not condition:
        raise ValueError(detail)


def read(name):
    return json.loads((RUN / (name + ".json")).read_bytes())


def git(*args):
    return subprocess.check_output(["git", "-C", ROOT, *args])


def git_digests(paths):
    result = {}
    with subprocess.Popen(["git", "-C", ROOT, "cat-file", "--batch"],
                          stdin=subprocess.PIPE, stdout=subprocess.PIPE) as batch:
        for path in sorted(paths):
            batch.stdin.write(f"{SHA}:{path}\n".encode())
            batch.stdin.flush()
            fields = batch.stdout.readline().split()
            require(len(fields) == 3 and fields[1] == b"blob", f"Missing Git blob {path}")
            result[path] = digest(batch.stdout.read(int(fields[2])))
            require(batch.stdout.read(1) == b"\n", f"Incomplete Git blob {path}")
        batch.stdin.close()
        require(batch.wait() == 0, "git cat-file failed")
    return result


frozen = read("candidate")
receipt = read("receipt")
candidate_digest = digest((RUN / "candidate.json").read_bytes())
require(candidate_digest == CANDIDATE_DIGEST == receipt["candidate"]["sha256"], "Candidate digest mismatch")
require(frozen["sha"] == receipt["sha"] == SHA, "Source SHA mismatch")
require(frozen["verificationId"] == receipt["verificationId"] == VERIFICATION_ID, "Verification ID mismatch")
require(receipt["sourceBound"] and not receipt["dirty"] and receipt["adapterMode"] == "fixture", "Unexpected F inputs")
require(receipt["result"] == "PASS_F_CONTROLLED" and receipt["gateResult"] == "NOT_RUN", "Unexpected F result")
require(receipt["realCloudCalls"] == 0 and all(row["exit"] == 0 for row in receipt["commands"]), "Unexpected F command result")
require(frozen["scopeDigest"] == receipt["releaseScopeDigest"] and len(frozen["packages"]) == 10, "Scope mismatch")
require(not frozen["approvals"]["formalContent"] and not frozen["approvals"]["formalAudience"], "Unexpected formal rights")

inputs, sources = read("candidate-inputs"), read("source-inputs")
require(digest(json.dumps(inputs, separators=(",", ":"), ensure_ascii=False).encode()) == frozen["inputDigest"],
        "Input manifest digest mismatch")
records = [(row["file"], row["sha256"]) for row in inputs]
records += [(os.path.relpath(LEARN / row["file"], ROOT), row["sha256"]) for row in sources]
assertions = read("assertions")
predecessors = [
    ("zhiqiranxyz/" + entry["file"], entry["sha256"]) for entry in assertions["coverage"]
]
repair = assertions["repair"]
predecessors += [
    ("zhiqiranxyz/" + repair[key]["file"], repair[key]["sha256"]) for key in ("rejectedGate", "repairReceipt")
]
predecessors += [(repair["migration"]["file"], repair["migration"]["sha256"])]
expected = records + predecessors
observed = git_digests({path for path, _ in expected})
for path, checksum in expected:
    require(observed[path] == checksum, f"Git input digest mismatch {path}")

prefix = "zhiqiranxyz/apps/learn/db/initialization"
historical = [path for path in observed if path.startswith(prefix + "/") and
              path.split("/")[-1][:3].isdigit() and 1 <= int(path.split("/")[-1][:3]) <= 47]
require(len(historical) == 47 and not git("diff", "--name-only", SHA + "^", SHA, "--", *historical),
        "Historical migrations changed")
migration = next(path for path in observed if path.startswith(prefix + "/048-"))

test_apps = {"learn": "vitest", "tool": "tool-vitest", "www": "www-vitest", "api": "api-vitest",
             "shared": "shared-vitest"}
counts = {}
passed = {}
for app, file in test_apps.items():
    report = read(file)
    entries = [entry for test_file in report["testResults"] for entry in test_file["assertionResults"]]
    counts[app] = len(entries)
    passed[app] = {entry["title"] for entry in entries if entry["status"] == "passed"}
    require(report["success"] and all(entry["status"] == "passed" for entry in entries)
            and counts[app] == report["numTotalTests"] == report["numPassedTests"], f"Test count mismatch {app}")
    mapped = assertions["applications"][app]
    require(counts[app] == len(mapped) and
            all(entry["status"] == "passed" and entry["title"] in passed[app] for entry in mapped),
            f"Assertion manifest mismatch {app}")
require(counts == frozen["assertions"] == receipt["candidate"]["assertions"], "Frozen test counts mismatch")
require(receipt["deployment"]["result"] == "PASS_STATIC_ONLY", "Unexpected deployment evidence")
for app, key in (("learn", "assertions"), ("tool", "toolAssertions")):
    for selector in receipt[key]:
        require(any(title.split(" ", 1)[0] == selector for title in passed[app]),
                f"Unmapped current F selector {app}/{selector}")
mapping_count = 0
for group in assertions["coverage"]:
    for selector in group["current"]:
        names = selector["tests"]
        require(bool(names) and set(names) <= passed[selector["app"]], "Unmapped predecessor selector")
        mapping_count += 1
for entry in repair["current"]:
    require(entry["title"] in passed["learn"], "Unmapped historic repair assertion")
for name, proof in frozen["proofs"].items():
    require(digest((RUN / (name + ".json")).read_bytes()) == proof["sha256"]
            and read(name)["result"] == proof["result"], f"Process or browser proof mismatch {name}")
for app, files in frozen["builds"].items():
    build = ROOT / "zhiqiranxyz/apps" / app / ".output"
    for entry in files:
        require(digest((build / entry["file"]).read_bytes()) == entry["sha256"],
                f"Local build mismatch {app}/{entry['file']}")

print(json.dumps({
    "result": "PASS_F_EVIDENCE_INTEGRITY",
    "sha": SHA,
    "verificationId": VERIFICATION_ID,
    "candidateSha256": candidate_digest,
    "receiptSha256": digest((RUN / "receipt.json").read_bytes()),
    "candidateGitInputsVerified": len(inputs),
    "runnerGitInputsVerified": len(sources),
    "historicalMigrationFilesUnchanged": len(historical),
    "sql048Sha256": observed[migration],
    "assertionMappingsVerified": mapping_count,
    "historicalRepairAssertionsVerified": len(repair["current"]),
    "currentRunnerSelectorsVerified": {"learn": len(receipt["assertions"]), "tool": len(receipt["toolAssertions"])},
    "passingTests": counts,
    "totalPassingTests": sum(counts.values()),
    "supplementalReportsVerified": sorted(frozen["proofs"]),
    "localBuildFilesVerified": {app: len(files) for app, files in frozen["builds"].items()},
}, indent=2))
