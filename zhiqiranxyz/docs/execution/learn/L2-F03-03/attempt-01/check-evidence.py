# coding: utf-8
"""Verify the local F03 evidence package against its recorded source and outputs."""
from pathlib import Path
import hashlib
import json
import re
import subprocess
import sys
import tarfile

OUT = Path(__file__).resolve().parent
ROOT = OUT.parents[5]
APP = ROOT / "zhiqiranxyz/apps/learn"
checks = 0

def digest(data):
    return hashlib.sha256(data).hexdigest()

def load(file):
    return json.loads((OUT / file).read_text())

def git(*args):
    return subprocess.check_output(["git", *args], cwd=ROOT)

def check(value, message):
    global checks
    assert value, message
    checks += 1

receipt = load("receipt.json")
candidate = load("f03-candidate.json")
sha = receipt["sha"]
run = receipt["verificationId"]
check(receipt["task"] == "L2-F03" and receipt["sourceBound"] and receipt["packageComplete"], "full F03 scope")
check(receipt["result"] == "PASS_F_CONTROLLED" and receipt["stage"] == "F", "task verdict")
check(receipt["gateResult"] == "NOT_RUN" and receipt["nextTask"] == "L2-F04-01", "stage and handoff")
check(receipt["node"] == "v24.22.1" and receipt["realCloudCalls"] == 0 and receipt["adapterMode"] == "fixture", "fixture environment")
check(len(receipt["commands"]) == 12 and all(c["exit"] == 0 and c["signal"] is None for c in receipt["commands"]), "12 successful commands")
check(candidate["sha"] == sha and candidate["verificationId"] == run and candidate["sourceDigest"] == receipt["sourceDigest"], "candidate binding")
check(candidate["gate"] == "NOT_RUN" and candidate["packageComplete"], "candidate limited to package")
for entry in load("source-inputs.json"):
    file = str((APP / entry["file"]).resolve().relative_to(ROOT))
    check(digest(git("show", sha + ":" + file)) == entry["sha256"], "frozen source " + file)

report = load("vitest.json")
check(report["numPassedTests"] == report["numTotalTests"] == receipt["testCount"], "complete Vitest report")
check(all(report[k] == 0 for k in ("numPendingTests", "numFailedTests", "numTodoTests")), "zero skips/failures")
assertions = load("assertions.json")
check(len(assertions) == 105 and len({item["testName"] for item in assertions}) == 105, "105 distinct package tests")
check(sum(a["task"] == "L2-F03-03" for a in assertions) == 8, "eight new tests")
tests = {"zhiqiranxyz/" + f["name"].split("/zhiqiranxyz/", 1)[1] + "#" + str(i): a
         for f in report["testResults"] for i, a in enumerate(f["assertionResults"])}
for item in assertions:
    result = tests[item["caseId"]]
    check(item["sha"] == sha and item["verificationId"] == run and result["fullName"] == item["testName"] and result["status"] == "passed", item["caseId"])

browser_names = ("self", "study", "prerequisites", "goals", "continuation", "recovery", "attempts", "reviews")
for name in browser_names:
    browser = load(name + "-browser.json")
    check(browser["verificationId"] == run and browser["result"].startswith("PASS_"), name)
    check(browser["realCloudCalls"] == browser["externalRequests"] == browser.get("modelCalls", browser.get("realModelCalls")) == 0 and not browser["pageErrors"], name + " isolation")
    check((OUT / (name + "-ledger.json")).is_file(), name + " observer")
check(load("attempts-browser.json")["result"] == "PASS_L20303_TRANSITIONS_BROWSER", "new browser path")
check(len(load("attempts-browser.json")["checks"]) == 11, "eleven attempt browser checks")
ledger = load("transitions-ledger.json")
check(len(ledger["attempts"]) == 7 and len(ledger["receipts"]) == 2 and ledger["outcomes"] == [], "attempts and receipt totals")
offline = next(a for a in ledger["attempts"] if a["enrollment_id"] == "study-offline-u1")
check(offline["state"] == "submitted" and offline["evidence_reference"] and offline["evidence_digest"], "offline original and cross-mode reference")
check(not any(r["evidence_id"] == offline["id"] for r in ledger["receipts"]), "no online result from offline")
migration = next(a for a in ledger["attempts"] if a["migrated_from"])
check(migration["state"] == "draft" and not migration["evidence_digest"], "clean migrated draft")
check(any(a["id"] == migration["migrated_from"] and a["state"] == "draft" for a in ledger["attempts"]), "old draft preserved")
check(len(ledger["historical"]) == 1 and ledger["historical"][0]["receipt_id"] is None, "historical mentor feedback has no receipt")
for name in ("edition-http", "teaching-http", "f0801-http"):
    check(load(name + ".json")["verificationId"] == run, name + " binding")

for file, field in (("predecessor-f0301.json", "decisionPredecessor"), ("predecessor-f0302.json", "transitionPredecessor"), ("predecessor-f02.json", "attemptPredecessor"), ("predecessor-gate.json", "predecessor")):
    check(digest((OUT / file).read_bytes()) == receipt[field]["sha256"], file)
check(digest((OUT / "predecessor-f02-candidate.json").read_bytes()) == receipt["attemptPredecessor"]["candidateSha256"], "F02 candidate binding")
for entry in load("preserved-inputs.json")["inputs"]:
    check(digest((ROOT / entry["file"]).read_bytes()) == entry["sha256"], entry["file"])
check((OUT / "forward-025.sql").read_bytes() == git("show", sha + ":zhiqiranxyz/apps/learn/db/initialization/025-attempt-transitions.sql"), "migration bytes")

gates = load("gates.json")
check(gates["L1-G-F"]["scopeSha"] == "039cd7331af6616e2c1eb9e3745164743489be14" and all(state == "NOT_RUN" for key, state in gates.items() if key != "L1-G-F"), "phase gates")
client = load("client-boundary.json")
check(client["sha"] == sha and client["verificationId"] == run and client["files"] and all(not item["forbiddenMatches"] for item in client["files"]), "bundle boundary")
with tarfile.open(OUT / "raw-logs.tar.gz") as archive:
    names = archive.getnames()
    check(sum(n.startswith("formal/") and n.endswith(".log") for n in names) >= 20, "complete command and browser logs")
    check(any(n.startswith("prior-formal/") and n.endswith("/receipt.json") for n in names), "first formal failure retained")
    check("development/f303-browser.log" in names and "development/f303-browser2.log" in names, "failed browser runs retained")

manifest = load("manifest.json")["files"]
actual = {str(p.relative_to(OUT)) for p in OUT.rglob("*") if p.is_file() and p.name not in ("manifest.json", "meta-checks.json")}
check({item["file"] for item in manifest} == actual, "manifest file set")
for item in manifest:
    check(digest((OUT / item["file"]).read_bytes()) == item["sha256"], item["file"])

changed = load("changed-files.json")
check(all(f.startswith("zhiqiranxyz/") for f in changed["files"]), "allowed modification scope")
if "--index" in sys.argv:
    files = git("diff", "--cached", "--name-only", "-z", changed["baselineSha"]).decode().strip("\0").split("\0")
    check(set(files) == set(changed["files"]), "exact task file set")
    for item in load("task-document-inputs.json"):
        check(digest(git("show", ":" + item["file"])) == item["candidateSha256"], "task-only doc " + item["file"])
    plan = git("show", ":zhiqiranxyz/docs/ZhiqiranXYZ学习应用开发实施计划.md").decode()
    check(len(re.findall(r'^- \[x\] <a id="task-l[123]-[fip][0-9]{2}-[0-9]{2}"', plan, re.M)) == 42, "42 completed subtasks")
    block = plan.split("#### L2-F03：", 1)[1].split('<a id="task-l2-f04"', 1)[0]
    check("task_status：`DONE`" in block and '- [x] <a id="task-l2-f03-03"' in block, "F03 complete")
result = {
    "result": "PASS_TASK_EVIDENCE_ONLY", "checks": checks, "sha": sha, "verificationId": run,
    "manifestSha256": digest((OUT / "manifest.json").read_bytes()),
}
if "--write" in sys.argv:
    (OUT / "meta-checks.json").write_text(json.dumps(result, indent=2) + "\n")
print(json.dumps(result))
