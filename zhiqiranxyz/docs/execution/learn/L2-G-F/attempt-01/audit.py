"""Verify the frozen F evidence against Git objects and the archived raw reports."""
import argparse
from collections import Counter
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import tarfile

here = Path(__file__).resolve().parent
repo = here.parents[5]
source = "3158131e2a17d20a6677cbabf398239418545dcd"
sealed = "83af65ddf691162f494ea332e37c08b7c7500e00"
frozen = "zhiqiranxyz/docs/execution/learn/L2-F08-03/attempt-01/"
scope = "zhiqiranxyz/docs/release/first-batch.md"
candidate_hash = "29df4cfa55e5372d628e3231267baed641ea8cf8b391fc3391340fcf90c7e918"
packages = ["L2-F01", "L2-F02", "L2-F03", "L2-F04", "L2-F05", "L2-F06", "L2-F08", "L2-F09", "L2-F10", "L2-F11"]
counts = {"learn": 701, "tool": 267, "www": 21, "api": 21, "shared": 8}


def git(*args, **kwargs):
    return subprocess.check_output(["git", "-C", str(repo), *args], **kwargs)


def hash_bytes(value):
    return sha256(value).hexdigest()


def blob(rev, file):
    return git("show", f"{rev}:{file}")


def original(name):
    file = frozen + name
    data = blob(sealed, file)
    assert (repo / file).read_bytes() == data, file
    return data


def verify_inputs(inputs):
    assert len(inputs) == len({row["file"] for row in inputs}) == 1404
    names = [f"{source}:{row['file']}" for row in inputs]
    data = git("cat-file", "--batch", input=("\n".join(names) + "\n").encode())
    offset = 0
    for row in inputs:
        line_end = data.index(b"\n", offset)
        _, kind, size = data[offset:line_end].split()
        end = line_end + 1 + int(size)
        assert kind == b"blob" and data[end:end + 1] == b"\n", row["file"]
        assert hash_bytes(data[line_end + 1:end]) == row["sha256"], row["file"]
        assert hash_bytes((repo / row["file"]).read_bytes()) == row["sha256"], row["file"]
        offset = end + 1
    assert offset == len(data)


def raw_results(receipt):
    reports = {"learn": "vitest.json", **{app: f"{app}-vitest.json" for app in counts if app != "learn"}}
    commands = receipt["commands"]
    assert len(commands) == 20 and all(row["exit"] == 0 and row["signal"] is None for row in commands)
    with tarfile.open(repo / (frozen + "raw-results.tar.gz"), "r:gz") as archive:
        assert set(archive.getnames()) == set(reports.values()) | {f"{row['label']}.log" for row in commands}
        results = {}
        for app, file in reports.items():
            report = json.load(archive.extractfile(file))
            assert report["success"] and report["numTotalTests"] == report["numPassedTests"] == counts[app]
            assert report["numFailedTests"] == report["numPendingTests"] == report["numTodoTests"] == 0
            prefix = "zhiqiranxyz/" + ("" if app == "shared" else f"apps/{app}/")
            results[app] = [
                {"file": row["name"].split(prefix, 1)[1], "title": test["title"], "name": test["fullName"], "status": test["status"]}
                for row in report["testResults"] for test in row["assertionResults"]
            ]
            assert len(results[app]) == counts[app] and all(row["status"] == "passed" for row in results[app])
    return results


def verify_coverage(coverage, results, candidate, receipt):
    prior_inputs = json.loads(blob(source, "zhiqiranxyz/apps/learn/acceptance/first-batch-predecessors.json"))
    assert len(coverage) == len(prior_inputs) == len(receipt["predecessors"]) == 11
    assert list(dict.fromkeys(row["package"] for row in prior_inputs)) == packages
    packages_report = Counter()
    distinct = set()
    for prior, mapped, recorded in zip(prior_inputs, coverage, receipt["predecessors"]):
        data = blob(source, "zhiqiranxyz/" + prior["file"])
        past = json.loads(data)
        assert hash_bytes(data) == prior["sha256"] and past["task"] == prior["task"]
        assert past["sourceBound"] and past["result"] == "PASS_F_CONTROLLED"
        assert past["packageComplete"] == (prior["package"] != "L2-F08")
        git("merge-base", "--is-ancestor", past["sha"], source)
        if prior["package"] == "L2-F08":
            assert past["releaseScopeDigest"] == candidate["scopeDigest"]
        assert recorded == {**prior, "sha": past["sha"]}
        selectors = [
            (prior["application"], title)
            for assertion in past["assertions"]
            for title in ([assertion] if isinstance(assertion, str) else assertion["tests"])
        ]
        selectors += [("learn", title) for title in past.get("learnAssertions", [])]
        selectors += [("tool", title) for title in past.get("toolAssertions", [])]
        rows = []
        for app, title in selectors:
            matched = [test["name"] for test in results[app] if test["title"] == title or test["title"].startswith(title + " ")]
            assert matched, (app, title)
            rows.append({"app": app, "title": title, "tests": matched})
            distinct.update((app, name) for name in matched)
        assert mapped == {**prior, "historicalSha": past["sha"], "current": rows}
        packages_report[prior["package"]] += len(rows)
    assert sum(packages_report.values()) == 587
    return dict(packages_report), len(distinct)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--check-builds", action="store_true", help="verify retained local build bytes too")
    args = parser.parse_args()
    git("merge-base", "--is-ancestor", source, sealed)
    manifest = json.loads(original("manifest.json"))
    assert len(manifest) == 17 and set(manifest) | {"manifest.json"} == {p.name for p in (repo / frozen).iterdir()}
    for file, expected in manifest.items():
        assert hash_bytes(original(file)) == expected, file
    receipt = json.loads(original("receipt.json"))
    candidate = json.loads(original("candidate.json"))
    assert candidate["sha"] == receipt["sha"] == source and receipt["sourceBound"]
    assert candidate["verificationId"] == receipt["verificationId"]
    assert receipt["task"] == "L2-F08" and receipt["packageComplete"] and receipt["result"] == "PASS_F_CONTROLLED"
    assert receipt["candidate"]["sha256"] == manifest["candidate.json"] == candidate_hash
    assert candidate["scopeDigest"] == receipt["releaseScopeDigest"] == hash_bytes(blob(source, scope))
    assert candidate["gate"] == receipt["gateResult"] == "NOT_RUN" and receipt["realCloudCalls"] == 0
    assert candidate["packages"] == packages and candidate["assertions"] == receipt["candidate"]["assertions"] == counts
    verify_inputs(json.loads(original("candidate-inputs.json")))
    assertions = json.loads(original("assertions.json"))
    results = raw_results(receipt)
    assert results == assertions["applications"]
    by_package, distinct = verify_coverage(assertions["coverage"], results, candidate, receipt)
    assert len(candidate["proofs"]) == 8
    for name, proof in candidate["proofs"].items():
        file = name + ".json"
        data = json.loads(original(file))
        assert proof["sha256"] == manifest[file] and proof["result"] == data["result"]
        assert data["verificationId"] == receipt["verificationId"] and data["realCloudCalls"] == 0
        assert not any(data.get(k) for k in ("realModelCalls", "modelCalls", "externalRequests", "pageErrors"))
    handoff = json.loads(original("handoff.json"))
    assert len(handoff) == 10 and all(row["status"] == "NOT_RUN" for row in handoff)
    assert candidate["approvals"]["formalContent"] == candidate["approvals"]["formalAudience"] == []
    builds = {}
    if args.check_builds:
        for app, files in candidate["builds"].items():
            for row in files:
                file = repo / "zhiqiranxyz/apps" / app / ".output" / row["file"]
                assert hash_bytes(file.read_bytes()) == row["sha256"], file
            builds[app] = len(files)
    print(json.dumps({
        "result": "PASS_FROZEN_EVIDENCE_INTEGRITY", "sha": source, "evidenceSha": sealed,
        "candidateSha256": candidate_hash, "verificationId": receipt["verificationId"],
        "inputFiles": 1404, "manifestFiles": 17, "retainedBuildFiles": builds,
        "archivedPassingTests": counts, "mappedSelectors": by_package,
        "distinctMappedTests": distinct, "sameRunSupplementalReceipts": 8,
        "handoffNotRun": len(handoff),
    }, indent=2))


if __name__ == "__main__":
    main()
