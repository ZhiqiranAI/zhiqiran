"""Execute bounded real OSS and STS checks from the two Shanghai RRSA workloads."""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import sys
import time
from datetime import datetime, timezone
from urllib.error import HTTPError
from urllib.parse import quote, urlencode
from urllib.request import ProxyHandler, Request, build_opener
from xml.etree import ElementTree
from uuid import uuid4

import oss_probe as oss
from probe import EXPECTED, STS_ENDPOINT, NoRedirect, ProbeError, read_token

ROOT = oss.FIXTURE.rsplit("/", 2)[0]
CANCEL = ROOT + "/owned/cancel.bin"
PARTS = ROOT + "/owned/multipart.bin"
OPS_ROLE = "learn-i01-oss-ops"
READ_ROLE = "learn-i01-read"
ALLOWED_KEYS = (oss.FIXTURE, oss.CANARY, CANCEL, PARTS)
now = lambda: datetime.now(timezone.utc)


def require(ok, code):
    if not ok:
        raise ProbeError(code)


def emit(run, phase, check, **data):
    print(json.dumps({"runId": run.run_id, "candidateSha": run.sha,
                      "probeDigest": run.digest, "at": now().isoformat(),
                      "phase": phase, "check": check, **data}), flush=True)


def sts(token, role, run, policy=None):
    session = "learn-i01-" + run.run_id + "-" + uuid4().hex[:8]
    form = {"Action": "AssumeRoleWithOIDC", "Version": "2015-04-01",
            "Format": "JSON", "RoleArn": role, "OIDCProviderArn": EXPECTED["provider"],
            "RoleSessionName": session, "OIDCToken": token, "DurationSeconds": "900",
            "RegionId": "cn-shanghai", "SignatureNonce": uuid4().hex,
            "Timestamp": now().strftime("%Y-%m-%dT%H:%M:%SZ")}
    if policy:
        form["Policy"] = json.dumps(policy, separators=(",", ":"))
    request = Request(STS_ENDPOINT, data=urlencode(form).encode("ascii"),
                      headers={"Content-Type": "application/x-www-form-urlencoded"})
    try:
        response = build_opener(ProxyHandler({}), NoRedirect()).open(request, timeout=10)
    except HTTPError as error:
        response = error
    with response:
        result = json.loads(response.read(65537))
        status = response.status
    request_id = result.get("RequestId")
    require(isinstance(request_id, str) and re.fullmatch(r"[A-Za-z0-9-]{8,80}", request_id),
            "STS_REQUEST_ID_MISSING")
    if status != 200:
        code = result.get("Code", "")
        require(isinstance(code, str) and re.fullmatch(r"[A-Za-z0-9_.-]{1,80}", code), "STS_ERROR_CODE")
        return status, request_id, code, None
    credentials = result["Credentials"]
    require(result["AssumedRoleUser"]["Arn"] == role + "/" + session and
            all(credentials.get(k) for k in ("AccessKeyId", "AccessKeySecret", "SecurityToken")),
            "STS_IDENTITY_MISMATCH")
    return status, request_id, None, credentials


def exchange(run, phase, check="exchange", policy=None):
    result = sts(read_token(), EXPECTED["role"], run, policy)
    require(result[0] == 200, "STS_EXCHANGE_FAILED")
    emit(run, phase, check, status=result[0], requestId=result[1],
         expiration=result[3]["Expiration"], role=EXPECTED["role"].rsplit("/", 1)[1])
    return result[3]


def send(run, phase, check, method, key, credentials, *, body=None, headers=None, query=""):
    require(now().timestamp() + 10 < run.until, "WINDOW_ENDING")
    require(key in ALLOWED_KEYS or (key is None and query == "versioning"), "KEY_OUT_OF_SCOPE")
    path = "/" if key is None else quote("/" + key, safe="/")
    headers = dict(headers or {})
    # urllib otherwise adds an unsigned form content type for body requests.
    if body is not None:
        headers.setdefault("content-type", "application/octet-stream")
    if credentials is not None:
        headers.update({"x-oss-date": now().strftime("%Y%m%dT%H%M%SZ"),
                        "x-oss-security-token": credentials["SecurityToken"],
                        "x-oss-content-sha256": "UNSIGNED-PAYLOAD"})
        headers["authorization"] = oss.authorization(method, "/" + oss.BUCKET + path, query,
            headers, credentials, oss.REGION, ("range",) if "range" in headers else ())
    req = Request("https://" + oss.HOST + path + ("?" + query if query else ""),
                  headers=headers, data=body, method=method)
    try:
        response = build_opener(ProxyHandler({}), NoRedirect()).open(req, timeout=8)
    except HTTPError as error:
        response = error
    with response:
        status, data = response.status, response.read(8193)
        meta = {k.lower(): v for k, v in response.headers.items()}
    request_id = meta.get("x-oss-request-id", "")
    require(re.fullmatch(r"[A-Za-z0-9-]{8,80}", request_id) and len(data) <= 8192, "OSS_RESPONSE_INVALID")
    code = ElementTree.fromstring(data).findtext("Code") if status >= 400 and data else None
    emit(run, phase, check, method=method, key=key, status=status, code=code, requestId=request_id,
         bytes=len(data), sha256=hashlib.sha256(data).hexdigest(), contentRange=meta.get("content-range"),
         contentLength=meta.get("content-length"), own=meta.get(oss.MARKER) == run.run_id,
         versioned="x-oss-version-id" in meta, location=bool(meta.get("location")))
    return status, meta, data, code


def versioning(request):
    status, _, body, _ = request("versioning", "GET", None, query="versioning")
    root = ElementTree.fromstring(body)
    require(status == 200 and root.tag.split("}")[-1] == "VersioningConfiguration" and not list(root),
            "BUCKET_HAS_VERSIONING")


def body_matches(run, key, value):
    status, meta, data, _ = value
    return status == 200 and data == oss.fixture_bytes(key) and meta.get(oss.MARKER) == run.run_id and "x-oss-version-id" not in meta


def seed(run, request):
    versioning(request)
    for key in ALLOWED_KEYS:
        require(request("preexisting", "HEAD", key)[0] == 404, "KEY_NOT_CONFIRMED_EMPTY")
    for key in (oss.FIXTURE, oss.CANARY):
        body = oss.fixture_bytes(key)
        require(request("put", "PUT", key, body=body, headers={
            oss.MARKER: run.run_id, "content-type": "text/plain", "x-oss-forbid-overwrite": "true",
        })[0] == 200, "PUT_NOT_CONFIRMED")
        require(body_matches(run, key, request("ownership", "GET", key)), "OBJECT_OWNERSHIP")
    for key, name in ((CANCEL, "cancel"), (PARTS, "multipart")):
        status, _, body, _ = request(name + "-init", "POST", key, body=b"", query="uploads")
        require(status == 200, "INITIATE_FAILED")
        upload = ElementTree.fromstring(body).findtext("UploadId", "")
        require(re.fullmatch(r"[A-Za-z0-9_-]{8,120}", upload), "INVALID_UPLOAD_ID")
        emit(run, "seed", name + "-upload-id", key=key, uploadId=upload)
        subresource = "uploadId=" + quote(upload, safe="")
        try:
            if name == "multipart":
                require(request("multipart-part", "PUT", key, body=b"I01 staged part",
                                query="partNumber=1&" + subresource)[0] == 200, "PART_FAILED")
        finally:
            require(request(name + "-abort", "DELETE", key, query=subresource)[0] == 204, "ABORT_FAILED")
        status, _, _, code = request(name + "-gone", "GET", key, query=subresource)
        require((status, code) == (404, "NoSuchUpload"), "UPLOAD_STILL_PRESENT")
        require(request(name + "-absent", "HEAD", key)[0] == 404, "ABORT_CREATED_OBJECT")


def read(run, request, credentials):
    key = oss.FIXTURE
    head = request("private-head", "HEAD", key)
    require(head[0] == 200 and head[1].get(oss.MARKER) == run.run_id and head[1].get("content-length") == "27",
            "HEAD_MISMATCH")
    require(body_matches(run, key, request("private-get", "GET", key)), "GET_MISMATCH")
    ranged = request("private-range", "GET", key, headers={"range": "bytes=0-5"})
    require(ranged[0] == 206 and ranged[1].get("content-range") == "bytes 0-5/27" and ranged[2] == b"L1-I01",
            "RANGE_MISMATCH")
    status, _, _, code = request("foreign-key", "GET", oss.CANARY)
    require((status, code) == (403, "AccessDenied"), "FOREIGN_DENIAL")
    status, _, _, code = send(run, "read", "anonymous", "GET", key, None)
    require((status, code) == (403, "AccessDenied"), "ANONYMOUS_DENIAL")
    invalid = dict(credentials, SecurityToken=credentials["SecurityToken"] + "invalid")
    require(send(run, "read", "invalid-token", "GET", key, invalid)[0] in (400, 403), "INVALID_TOKEN_ACCEPTED")
    policy = {"Version": "1", "Statement": [{"Effect": "Deny", "Action": ["oss:GetObject"],
                 "Resource": [f"acs:oss:*:*:{oss.BUCKET}/{key}"]}]}
    restricted = exchange(run, "read", "restricted-exchange", policy)
    status, _, _, code = send(run, "read", "revoked-read", "GET", key, restricted)
    require((status, code) == (403, "AccessDenied"), "REVOKED_READ_ACCEPTED")


def sts_controls(run, phase):
    own = EXPECTED["role"]
    foreign = own.rsplit("/", 1)[0] + "/" + (OPS_ROLE if own.endswith(READ_ROLE) else READ_ROLE)
    status, request_id, code, _ = sts(read_token(), foreign, run)
    emit(run, phase, "foreign-role", status=status, requestId=request_id, code=code,
         target=foreign.rsplit("/", 1)[-1])
    require(status != 200, "FOREIGN_ROLE_ACCEPTED")
    require(status in (400, 403) or (status, code) == (401, "AuthenticationFail.NoPermission"),
            "FOREIGN_ROLE_UNEXPECTED_STATUS")
    token_var = "ALIBABA_CLOUD_OIDC_TOKEN_FILE"
    token_path = os.environ.pop(token_var)
    try:
        try:
            read_token()
        except (ProbeError, OSError, KeyError):
            emit(run, phase, "missing-mount", rejected=True)
        else:
            raise ProbeError("MISSING_MOUNT_ACCEPTED")
    finally:
        os.environ[token_var] = token_path
    for field in ("audience", "subject"):
        expected = EXPECTED[field]
        EXPECTED[field] = expected + "-i01-negative"
        try:
            try:
                read_token()
            except ProbeError as error:
                require(str(error) == "OIDC_CLAIMS_MISMATCH", "WRONG_CLAIM_FAILURE")
                emit(run, phase, "wrong-" + field, rejected=True)
            else:
                raise ProbeError("WRONG_CLAIM_ACCEPTED")
        finally:
            EXPECTED[field] = expected


def refresh(run, initial):
    expires = datetime.fromisoformat(initial["Expiration"].replace("Z", "+00:00"))
    require(expires.timestamp() + 45 < run.until, "REFRESH_WINDOW_TOO_SHORT")
    require(body_matches(run, oss.FIXTURE, send(run, "refresh", "initial-read", "GET", oss.FIXTURE, initial)),
            "INITIAL_CREDENTIAL_READ_FAILED")
    time.sleep(max(0, expires.timestamp() - now().timestamp() + 2))
    # The retained credential must now be unusable; refresh always re-reads the mounted token.
    expired = send(run, "refresh", "expired-read", "GET", oss.FIXTURE, initial)
    require(expired[0] == 403 and expired[3] in ("SecurityTokenExpired", "InvalidAccessKeyId"),
            "EXPIRED_DENIAL_UNPROVEN")
    next_value = exchange(run, "refresh", "refreshed")
    require(next_value["SecurityToken"] != initial["SecurityToken"], "REFRESH_REUSED_CREDENTIALS")
    require(body_matches(run, oss.FIXTURE, send(run, "refresh", "refreshed-read", "GET", oss.FIXTURE, next_value)),
            "REFRESH_READ_FAILED")


def cleanup(run, request):
    versioning(request)
    for key in (oss.FIXTURE, oss.CANARY):
        value = request("cleanup-ownership", "GET", key)
        if (value[0], value[3]) == (404, "NoSuchKey"):
            continue
        require(body_matches(run, key, value), "REFUSE_UNOWNED_OBJECT")
        require(request("cleanup-delete", "DELETE", key)[0] == 204, "CLEANUP_DELETE_FAILED")
    for key in (CANCEL, PARTS):
        require(request("cleanup-upload-target", "HEAD", key)[0] == 404, "UNEXPECTED_UPLOAD_ARTIFACT")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("phase", choices=("seed", "read", "refresh", "cleanup", "verify"))
    parser.add_argument("--run-id", required=True)
    parser.add_argument("--sha", required=True)
    parser.add_argument("--digest", required=True)
    parser.add_argument("--until", type=int, required=True)
    parser.add_argument("--recover-upload", action="append", default=[])
    run = parser.parse_args()
    try:
        require(re.fullmatch(r"[a-f0-9]{24}", run.run_id) and re.fullmatch(r"[a-f0-9]{40}", run.sha)
                and re.fullmatch(r"[a-f0-9]{64}", run.digest), "INVALID_RUN_BINDING")
        require(hashlib.sha256(Path(__file__).read_bytes()).hexdigest() == run.digest, "PROBE_DIGEST_MISMATCH")
        require(30 < run.until - now().timestamp() <= 1500, "INVALID_WINDOW")
        role = EXPECTED["role"].rsplit("/", 1)[1]
        require(role == (READ_ROLE if run.phase in ("read", "refresh") else OPS_ROLE), "PHASE_ROLE")
        credentials = exchange(run, run.phase)
        def request(check, method, key, **kwargs):
            return send(run, run.phase, check, method, key, credentials, **kwargs)
        if run.phase == "seed":
            seed(run, request)
            sts_controls(run, run.phase)
        elif run.phase == "read":
            read(run, request, credentials)
            sts_controls(run, run.phase)
        elif run.phase == "refresh":
            refresh(run, credentials)
        elif run.phase == "cleanup":
            for recorded in run.recover_upload:
                label, _, upload = recorded.partition(":")
                key = {"cancel": CANCEL, "multipart": PARTS}.get(label)
                require(key and re.fullmatch(r"[A-Za-z0-9_-]{8,120}", upload), "INVALID_RECOVERY_UPLOAD")
                subresource = "uploadId=" + quote(upload, safe="")
                status, _, _, code = request("recover-upload", "DELETE", key, query=subresource)
                require(status == 204 or (status, code) == (404, "NoSuchUpload"), "ABORT_RECOVERY_FAILED")
            cleanup(run, request)
        else:
            versioning(request)
            for key in ALLOWED_KEYS:
                value = request("absence", "GET", key)
                require((value[0], value[3]) == (404, "NoSuchKey"), "RESIDUAL_OBJECT")
        emit(run, run.phase, "complete", status="PASS")
    except Exception as error:
        emit(run, run.phase, "complete", status="FAIL", reason=str(error) if isinstance(error, ProbeError) else type(error).__name__)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
