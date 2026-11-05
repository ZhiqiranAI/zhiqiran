"""Audit the pinned L1 F receipt and source without loading runtime configuration."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess

repo = Path(__file__).resolve().parents[6]
source = "039cd7331af6616e2c1eb9e3745164743489be14"
frozen = "a8b5e380099e937ef0e8d9b6a1a90f8836e4e7c4"
gate_commit = "8b226c30fe4a2142fa421b1e9fa8ebeeeb50bf15"
review_base = "910816f69f998fe9e930573b6531855a26888f1e"
scope_path = "zhiqiranxyz/docs/release/first-batch.md"
gate_path = "zhiqiranxyz/docs/execution/learn/L1-G-F/attempt-02/gate.json"
bundle = "zhiqiranxyz/docs/execution/learn/L1-F08-03/attempt-02/runner/"


def git(*args, **kwargs):
    return subprocess.check_output(["git", "-C", str(repo), *args], **kwargs)


def obj(commit, path):
    return git("show", f"{commit}:{path}")


def sha(data):
    return sha256(data).hexdigest()


def verify_archived(commit, path, expected):
    data = obj(commit, path)
    assert sha(data) == expected, path
    assert (repo / path).read_bytes() == data, path
    return data


def verify_inputs(rows):
    names = [f"{source}:{row['file']}" for row in rows]
    data = git("cat-file", "--batch", input=("\n".join(names) + "\n").encode())
    offset = 0
    for row in rows:
        line_end = data.index(b"\n", offset)
        _, kind, length = data[offset:line_end].split()
        end = line_end + 1 + int(length)
        assert kind == b"blob" and data[end:end + 1] == b"\n", row["file"]
        assert int(length) == row["bytes"] and sha(data[line_end + 1:end]) == row["sha256"], row["file"]
        offset = end + 1
    assert offset == len(data)


def main():
    for a, b in [(source, frozen), (frozen, gate_commit), (gate_commit, review_base)]:
        git("merge-base", "--is-ancestor", a, b)
    gate = json.loads(verify_archived(gate_commit, gate_path, "1ebc7cd04f73dc8293785de2326159d883605b940ec992c0d2866438bf2183f0"))
    assert gate["id"] == "L1-G-F" and gate["result"] == "PASS" and gate["admission"] == "READY"
    assert gate["sha"] == gate["candidateSourceSha"] == source and gate["candidateEvidenceSha"] == frozen
    candidate_path = ((repo / gate_path).parent / gate["candidateFile"]).resolve().relative_to(repo)
    assert candidate_path.as_posix() == bundle + "l1-candidate.json"
    candidate = json.loads(verify_archived(frozen, candidate_path.as_posix(), gate["candidateSha256"]))
    assert candidate["sourceSha"] == source and candidate["sourceMatchesCommittedTree"]
    assert candidate["sourceDigest"] == gate["candidateSourceDigest"]
    assert candidate["result"] == "FROZEN_F_CANDIDATE_ONLY" and candidate["images"] == "NOT_BUILT"
    assert candidate["externalActions"] is False
    verify_inputs(candidate["inputs"])
    assert len(candidate["inputs"]) == len({row["file"] for row in candidate["inputs"]}) == 630

    files = {row["file"]: verify_archived(frozen, bundle + row["file"], row["sha256"])
             for row in candidate["bundleFiles"]}
    assert len(files) == 15
    for row in candidate["originalEvidence"]:
        verify_archived(frozen, row["file"], row["sha256"])
    run = json.loads(files["receipt.json"])
    assert run["sha"] == source and run["sourceDigest"] == gate["candidateSourceDigest"]
    assert run["verificationId"] == candidate["verificationId"] == gate["frozenControlledResults"]["verificationId"]
    assert run["result"] == "PASS_F_CONTROLLED" and run["realCloudCalls"] == 0 and run["gateResult"] == "NOT_RUN"
    for name, expected in [("vitest.json", 358), ("closure-evidence/www.json", 21)]:
        result = json.loads(files[name])
        assert result["success"] and result["numPassedTests"] == result["numTotalTests"] == expected
        assert result["numFailedTests"] == result["numPendingTests"] == result["numTodoTests"] == 0

    scope = verify_archived(review_base, scope_path, "7dc525b0d2c845161aa1dfa74b20b9a3fdf7fe0e30ba4ffb30f8367d63bf1ddb").decode()
    first_l1 = next(row for row in scope.splitlines() if row.startswith("| 首批 L1 |"))
    assert "D02/D06/D16" in first_l1 and "线下" in first_l1
    offline = candidate["releaseScope"]
    assert offline["deliveryMode"] == "offline_cohort"
    assert offline["units"] == ["learn-web", "learn-worker", "learn-converter", "www"]
    assert set(offline["excluded"]) >= {"online-self-paced-release", "tool-execution", "certification"}
    assert offline["externalAuthorization"] == "NOT_GRANTED"

    flow = json.loads(obj(source, "zhiqiranxyz/apps/learn/deploy/flow-contract.json"))
    assert not flow["enabled"] and not flow["autoDDL"]
    integration = "zhiqiranxyz/apps/learn/tests/integration"
    policy = "zhiqiranxyz/apps/learn/scripts/stage-policy.mjs"
    for revision in (source, review_base):
        assert not git("ls-tree", "-r", "--name-only", revision, "--", integration).strip()
        assert b"  I: {}," in obj(revision, policy)
    sql = git("ls-tree", "-r", "--name-only", source, "--", "zhiqiranxyz/apps/learn/db/initialization").decode().splitlines()
    assert len(sql) == 17 and sql[-1].endswith("/permissions.sql")
    changes = git("diff", "--name-only", "-z", source, review_base, "--", *candidate["inputPaths"]).split(b"\0")
    changed = len([name for name in changes if name])
    assert changed > 0 and source != review_base

    print(json.dumps({
        "result": "PASS_LOCAL_CANDIDATE_MATCH",
        "candidateSha": source, "evidenceSha": frozen, "gateEvidenceSha": gate_commit,
        "candidateSha256": gate["candidateSha256"], "verificationId": run["verificationId"],
        "matchedSourceInputs": len(candidate["inputs"]), "matchedBundleFiles": len(files),
        "matchedOriginalEvidenceFiles": len(candidate["originalEvidence"]),
        "frozenControlledResults": gate["frozenControlledResults"],
        "scope": {"samples": ["D02", "D06", "D16"], **offline},
        "reviewBaseSha": review_base, "changedPathsInFrozenInputScope": changed,
        "reviewBaseGateApplicable": False, "l1IntegrationSuite": "MISSING_STAGE_ASSERTIONS",
        "initializationSql": sql, "flowEnabled": False, "images": candidate["images"],
        "realCloudCalls": 0,
    }, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
