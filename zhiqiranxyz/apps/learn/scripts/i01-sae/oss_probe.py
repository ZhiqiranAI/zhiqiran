"""Signing and fixed byte validation shared with the reviewed SAE OSS probe."""
import hashlib
import hmac
import json
from pathlib import Path

from probe import ProbeError

ROOT = Path(__file__).resolve().parent
PLAN = json.loads((ROOT / "fixtures.json").read_text(encoding="utf-8"))
BUCKET = "zhiqiranxyz"
REGION = "cn-shanghai"
HOST = "zhiqiranxyz.oss-cn-shanghai-internal.aliyuncs.com"
FIXTURE = "learn/i01/l1-i01-20261110-01/owned/fixture.txt"
CANARY = "learn/i01/l1-i01-20261110-01/deny/known.txt"
MARKER = "x-oss-meta-i01-run"

def require(condition, reason):
    if not condition:
        raise ProbeError(reason)


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def authorization(method, uri, query, headers, credentials, region, additional=()):
    canonical_headers = "".join(
        f"{name}:{headers[name].strip()}\n" for name in sorted(headers)
        if name.startswith("x-oss-") or name in ("content-md5", "content-type", *additional)
    )
    signed = ";".join(sorted(additional))
    canonical = "\n".join((method, uri, query, canonical_headers, signed, "UNSIGNED-PAYLOAD"))
    timestamp = headers["x-oss-date"]
    scope = f"{timestamp[:8]}/{region}/oss/aliyun_v4_request"
    to_sign = "\n".join(("OSS4-HMAC-SHA256", timestamp, scope, sha256(canonical.encode())))
    key = ("aliyun_v4" + credentials["AccessKeySecret"]).encode()
    for component in scope.split("/"):
        key = hmac.digest(key, component.encode(), "sha256")
    signature = hmac.new(key, to_sign.encode(), hashlib.sha256).hexdigest()
    optional = f",AdditionalHeaders={signed}" if signed else ""
    return f"OSS4-HMAC-SHA256 Credential={credentials['AccessKeyId']}/{scope}{optional},Signature={signature}"


def fixture_bytes(key):
    sample = PLAN["objects"][key]
    data = (ROOT / sample["file"]).read_bytes()
    require(len(data) == sample["sizeBytes"] and sha256(data) == sample["sha256"], "LOCAL_SAMPLE_MISMATCH")
    return data
