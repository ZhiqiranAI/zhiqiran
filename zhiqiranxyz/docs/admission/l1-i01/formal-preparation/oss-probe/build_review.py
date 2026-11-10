"""Build reproducible review ZIPs from the recorded STS probe, without network I/O."""

import hashlib
import io
import json
import sys
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT = Path(__file__).resolve().parent
STS_SHA = "edaa8b465a3d179eb68948a153a0425a4bf8633b98b7e6995993cf1158818147"


def json_bytes(data):
    return (json.dumps(data, indent=2, sort_keys=True) + "\n").encode()


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def pack(files):
    result = io.BytesIO()
    with ZipFile(result, "w") as archive:
        for name, data in sorted(files.items()):
            entry = ZipInfo(name, (2026, 11, 10, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, data, compress_type=ZIP_DEFLATED)
    return result.getvalue()


def build(sts_path, output):
    source = sts_path.read_bytes()
    if sha256(source) != STS_SHA:
        raise ValueError("STS probe digest differs from the successful SAE receipt")
    with ZipFile(io.BytesIO(source)) as archive:
        reader = json.loads(archive.read("target.json"))
        sts_code = archive.read("probe.py").decode()
    sts_code = sts_code.replace("def exchange():", "def exchange(with_credentials=False):")
    old_return = '    return {"status": "STS_EXCHANGE_OK", "requestId": request_id, "expiration": expiration.isoformat()}'
    if sts_code.count(old_return) != 1:
        raise ValueError("Unexpected STS probe source")
    sts_code = sts_code.replace(old_return, old_return.replace("return", "receipt =", 1)
                                + "\n    return (receipt, credentials) if with_credentials else receipt")

    prior = json.loads((ROOT.parent / "oss-sts-probe-draft.json").read_bytes())
    fixture = prior["objects"]["fixture"]
    body = fixture["bodyUtf8"].encode()
    if sha256(body) != fixture["sha256"] or len(body) != fixture["sizeBytes"]:
        raise ValueError("Existing fixture manifest does not match its bytes")
    samples = {
        fixture["key"]: ("fixture.txt", body),
        prior["objects"]["negativeControl"]["key"]: ("known.txt", b"L1-I01 private denial canary\n"),
    }
    manifest = {"objects": {
        key: {"file": name, "sizeBytes": len(data), "sha256": sha256(data)}
        for key, (name, data) in samples.items()
    }}
    shared = {name: data for name, data in samples.values()}
    shared.update({"fixtures.json": json_bytes(manifest), "probe.py": sts_code.encode(),
                   "oss_probe.py": (ROOT / "oss_probe.py").read_bytes()})

    operator = dict(reader)
    operator["role"] = reader["role"].rsplit("/", 1)[0] + "/learn-i01-oss-ops"
    operator["subject"] = reader["subject"].replace("learni01read:sae-oidc-sa", "learni01ossops:sae-oidc-sa")
    if operator["subject"] == reader["subject"]:
        raise ValueError("Could not construct proposed operator subject")
    account = operator["role"].split(":")[3]
    bucket_arn = f"acs:oss:*:{account}:zhiqiranxyz"
    trust = {"Version": "1", "Statement": [{
        "Effect": "Allow", "Action": "sts:AssumeRole", "Principal": {"Federated": [operator["provider"]]},
        "Condition": {"StringEquals": {
            "oidc:iss": [operator["issuer"]], "oidc:aud": [operator["audience"]], "oidc:sub": [operator["subject"]],
        }},
    }]}
    policy = {"Version": "1", "Statement": [
        {"Effect": "Allow", "Action": ["oss:GetBucketVersioning"], "Resource": [bucket_arn]},
        {"Effect": "Allow", "Action": ["oss:GetObject", "oss:PutObject", "oss:DeleteObject"],
         "Resource": [f"{bucket_arn}/{key}" for key in samples]},
    ]}
    files = {name: data for name, data in samples.values()}
    files.update({
        "fixtures.json": shared["fixtures.json"],
        "operator-trust.review.json": json_bytes(trust),
        "operator-policy.review.json": json_bytes(policy),
        "oss-reader.review.zip": pack(dict(shared, **{"target.json": json_bytes(reader)})),
        "oss-operator.review.zip": pack(dict(shared, **{"target.json": json_bytes(operator)})),
    })
    output.mkdir(parents=True, exist_ok=True)
    for name, data in files.items():
        (output / name).write_bytes(data)
        print(f"{sha256(data)}  {name}")


if __name__ == "__main__":
    build(Path(sys.argv[1]), Path(sys.argv[2]))
