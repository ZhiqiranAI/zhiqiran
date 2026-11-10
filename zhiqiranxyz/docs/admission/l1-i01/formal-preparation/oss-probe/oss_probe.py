"""Fixed-key OSS probe for the approved Shanghai SAE workloads."""

import argparse
import base64
import hashlib
import hmac
import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import ProxyHandler, Request, build_opener
from xml.etree import ElementTree

from probe import EXPECTED, NoRedirect, ProbeError, exchange

ROOT = Path(__file__).resolve().parent
PLAN = json.loads((ROOT / "fixtures.json").read_text(encoding="utf-8"))
BUCKET = "zhiqiranxyz"
REGION = "cn-shanghai"
HOST = "zhiqiranxyz.oss-cn-shanghai-internal.aliyuncs.com"
FIXTURE = "learn/i01/l1-i01-20261110-01/owned/fixture.txt"
CANARY = "learn/i01/l1-i01-20261110-01/deny/known.txt"
MARKER = "x-oss-meta-i01-run"
REQUEST_TIMEOUT = 8
CLEANUP_RESERVE_SECONDS = 180
MAX_DATA_WINDOW_SECONDS = 540


def emit(**fields):
    print(json.dumps(fields), flush=True)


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


def request(method, key, credentials, deadline, *, body=None, headers=None):
    require(deadline - datetime.now(timezone.utc).timestamp() > REQUEST_TIMEOUT, "WINDOW_ENDING")
    is_versioning = key is None and method == "GET" and credentials is not None
    require(is_versioning or key in (FIXTURE, CANARY), "KEY_OUT_OF_SCOPE")
    path = "/" if is_versioning else quote("/" + key, safe="/")
    query = "versioning" if is_versioning else ""
    headers = dict(headers or {})
    if credentials is not None:
        headers.update({
            "x-oss-date": datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ"),
            "x-oss-security-token": credentials["SecurityToken"],
            "x-oss-content-sha256": "UNSIGNED-PAYLOAD",
        })
        additional = ("range",) if "range" in headers else ()
        headers["authorization"] = authorization(
            method, "/" + BUCKET + path, query, headers, credentials, REGION, additional,
        )
    url = f"https://{HOST}{path}" + ("?" + query if query else "")
    req = Request(url, method=method, headers=headers, data=body)
    try:
        try:
            response = build_opener(ProxyHandler({}), NoRedirect()).open(req, timeout=REQUEST_TIMEOUT)
        except HTTPError as error:
            response = error
        with response:
            status = response.code
            meta = {k.lower(): v for k, v in response.headers.items()}
            data = response.read(8193)
    except (URLError, OSError):
        emit(method=method, key=key or "?versioning", status="OUTCOME_UNKNOWN")
        raise ProbeError("OSS_TRANSPORT_UNKNOWN") from None

    error_code = None
    if status >= 400 and len(data) <= 8192:
        try:
            code = ElementTree.fromstring(data).findtext("Code", "")
            if re.fullmatch(r"[A-Za-z0-9]{1,50}", code):
                error_code = code
        except ElementTree.ParseError:
            pass
    request_id = meta.get("x-oss-request-id", "")
    safe_id = request_id if re.fullmatch(r"[A-Za-z0-9-]{8,80}", request_id) else None
    emit(method=method, key=key or "?versioning", status=status, code=error_code, requestId=safe_id)
    require(safe_id is not None and len(data) <= 8192, "OSS_RESPONSE_INVALID")
    return status, meta, data, error_code


def require_unversioned(send):
    status, _, body, _ = send("GET", None)
    require(status == 200, "VERSIONING_QUERY_FAILED")
    root = ElementTree.fromstring(body)
    require(root.tag.split("}")[-1] == "VersioningConfiguration" and not list(root), "BUCKET_HAS_VERSIONING")


def fixture_bytes(key):
    sample = PLAN["objects"][key]
    data = (ROOT / sample["file"]).read_bytes()
    require(len(data) == sample["sizeBytes"] and sha256(data) == sample["sha256"], "LOCAL_SAMPLE_MISMATCH")
    return data


def owned(meta, data, key, nonce):
    require(meta.get(MARKER) == nonce and "x-oss-version-id" not in meta, "OBJECT_OWNER_UNCONFIRMED")
    require(data == fixture_bytes(key), "OBJECT_BYTES_MISMATCH")


def seed(send, nonce):
    require_unversioned(send)
    for key in (FIXTURE, CANARY):
        status, _, _, _ = send("HEAD", key)
        require(status == 404, "KEY_NOT_CONFIRMED_EMPTY")
    for key in (FIXTURE, CANARY):
        data = fixture_bytes(key)
        headers = {
            MARKER: nonce,
            "content-type": "text/plain",
            "content-md5": base64.b64encode(hashlib.md5(data).digest()).decode(),
            "x-oss-forbid-overwrite": "true",
        }
        status, meta, _, _ = send("PUT", key, body=data, headers=headers)
        require(status == 200 and "x-oss-version-id" not in meta, "PUT_NOT_CONFIRMED")
        status, meta, data, _ = send("GET", key)
        require(status == 200, "SEED_GET_FAILED")
        owned(meta, data, key, nonce)


def read(send, anonymous, nonce):
    data = fixture_bytes(FIXTURE)
    status, meta, body, _ = send("HEAD", FIXTURE)
    require(status == 200 and not body and meta.get("content-length") == str(len(data))
            and meta.get(MARKER) == nonce, "HEAD_MISMATCH")
    status, meta, body, _ = send("GET", FIXTURE)
    require(status == 200, "GET_FAILED")
    owned(meta, body, FIXTURE, nonce)
    status, meta, body, _ = send("GET", FIXTURE, headers={"range": "bytes=0-5"})
    require(status == 206 and meta.get("content-range") == f"bytes 0-5/{len(data)}"
            and meta.get("content-length") == "6" and meta.get(MARKER) == nonce
            and body == b"L1-I01", "RANGE_MISMATCH")
    status, _, _, code = send("GET", CANARY)
    require((status, code) == (403, "AccessDenied"), "CANARY_DENIAL_UNPROVEN")
    status, _, _, code = anonymous("GET", FIXTURE)
    require((status, code) == (403, "AccessDenied"), "ANONYMOUS_DENIAL_UNPROVEN")


def cleanup(send, nonce):
    require_unversioned(send)
    pending = []
    for key in (FIXTURE, CANARY):
        try:
            status, meta, data, code = send("GET", key)
            if (status, code) == (404, "NoSuchKey"):
                continue
            require(status == 200, "OWNERSHIP_QUERY_FAILED")
            owned(meta, data, key, nonce)
            status, _, _, _ = send("DELETE", key)
            require(status == 204, "DELETE_NOT_CONFIRMED")
        except ProbeError as error:
            pending.append(key)
            emit(key=key, status=str(error))
    require(not pending, "CLEANUP_REQUIRES_RECONCILIATION")


def verify(send):
    require_unversioned(send)
    unconfirmed = []
    for key in (FIXTURE, CANARY):
        try:
            status, _, _, code = send("GET", key)
            require((status, code) == (404, "NoSuchKey"), "KEY_ABSENCE_UNCONFIRMED")
        except ProbeError as error:
            unconfirmed.append(key)
            emit(key=key, status=str(error))
    require(not unconfirmed, "RESIDUAL_STATE_UNCONFIRMED")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("phase", choices=("seed", "read", "cleanup", "verify"))
    parser.add_argument("--live", action="store_true")
    parser.add_argument("--nonce", required=True)
    parser.add_argument("--until", required=True, type=int, help="Approved UTC deadline as Unix seconds")
    args = parser.parse_args()
    try:
        require(args.live, "LIVE_SWITCH_REQUIRED")
        require(re.fullmatch(r"[0-9a-f]{32}", args.nonce), "INVALID_RUN_NONCE")
        remaining = args.until - datetime.now(timezone.utc).timestamp()
        minimum = CLEANUP_RESERVE_SECONDS if args.phase == "seed" else 30
        require(minimum < remaining <= MAX_DATA_WINDOW_SECONDS, "INVALID_EXECUTION_WINDOW")
        role = EXPECTED["role"].rsplit("/", 1)[1]
        require(role == ("learn-i01-read" if args.phase == "read" else "learn-i01-oss-ops"), "PHASE_ROLE_MISMATCH")
        for key in (FIXTURE, CANARY):
            fixture_bytes(key)
        sts, credentials = exchange(with_credentials=True)
        emit(**sts)

        def send(method, key, **kwargs):
            return request(method, key, credentials, args.until, **kwargs)

        def anonymous(method, key):
            return request(method, key, None, args.until)

        if args.phase == "seed":
            seed(send, args.nonce)
        elif args.phase == "read":
            read(send, anonymous, args.nonce)
        elif args.phase == "cleanup":
            cleanup(send, args.nonce)
        else:
            verify(send)
        emit(phase=args.phase, status="PASS")
    except ProbeError as error:
        emit(phase=args.phase, status=str(error))
        return 1
    except Exception:
        emit(phase=args.phase, status="PROBE_INPUT_OR_RESPONSE_ERROR")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
