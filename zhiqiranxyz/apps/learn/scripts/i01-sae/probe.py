"""Single-shot Shanghai SAE read-role STS probe. No network calls in serve mode."""

import base64
import json
import os
import re
import sys
import uuid
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, ProxyHandler, Request, build_opener

STS_ENDPOINT = "https://sts-vpc.cn-shanghai.aliyuncs.com/"
EXPECTED = json.loads(Path(__file__).with_name("target.json").read_text(encoding="utf-8"))


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


class HealthHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(204 if self.path == "/healthz" else 404)
        self.end_headers()

    def log_message(self, fmt, *args):
        pass


class ProbeError(Exception):
    pass


def read_token():
    if (
        os.environ.get("ALIBABA_CLOUD_ROLE_ARN") != EXPECTED["role"]
        or os.environ.get("ALIBABA_CLOUD_OIDC_PROVIDER_ARN") != EXPECTED["provider"]
    ):
        raise ProbeError("ROLE_OR_PROVIDER_MISMATCH")
    path = Path(os.environ["ALIBABA_CLOUD_OIDC_TOKEN_FILE"])
    with path.open("rb") as f:
        token = f.read(20_001).strip().decode("ascii")
    parts = token.split(".")
    if len(parts) != 3 or len(token) > 20_000:
        raise ProbeError("INVALID_TOKEN_FORMAT")
    claims = json.loads(base64.urlsafe_b64decode(parts[1] + "=" * (-len(parts[1]) % 4)))
    audiences = claims.get("aud")
    if isinstance(audiences, str):
        audiences = [audiences]
    if (
        claims.get("iss") != EXPECTED["issuer"]
        or claims.get("sub") != EXPECTED["subject"]
        or not isinstance(audiences, list)
        or EXPECTED["audience"] not in audiences
    ):
        raise ProbeError("OIDC_CLAIMS_MISMATCH")
    return token


def exchange(with_credentials=False):
    token = read_token()
    session = "learn-i01-read-" + uuid.uuid4().hex[:16]
    form = {
        "Action": "AssumeRoleWithOIDC",
        "Version": "2015-04-01",
        "Format": "JSON",
        "RoleArn": EXPECTED["role"],
        "OIDCProviderArn": EXPECTED["provider"],
        "RoleSessionName": session,
        "OIDCToken": token,
        "DurationSeconds": "900",
        "RegionId": "cn-shanghai",
        "SignatureNonce": uuid.uuid4().hex,
        "Timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
    }
    request = Request(
        STS_ENDPOINT,
        data=urlencode(form).encode("ascii"),
        headers={"Content-Type": "application/x-www-form-urlencoded"},
        method="POST",
    )
    try:
        with build_opener(ProxyHandler({}), NoRedirect()).open(request, timeout=10) as response:
            result = json.loads(response.read(65_536))
    except HTTPError as e:
        raise ProbeError(f"STS_HTTP_{e.code}") from None

    if result["AssumedRoleUser"]["Arn"] != EXPECTED["role"] + "/" + session:
        raise ProbeError("ASSUMED_ROLE_MISMATCH")
    credentials = result["Credentials"]
    if any(not credentials.get(key) for key in ("AccessKeyId", "AccessKeySecret", "SecurityToken")):
        raise ProbeError("INCOMPLETE_CREDENTIALS")
    expiration = datetime.strptime(credentials["Expiration"], "%Y-%m-%dT%H:%M:%SZ")
    expiration = expiration.replace(tzinfo=timezone.utc)
    if expiration <= datetime.now(timezone.utc):
        raise ProbeError("EXPIRED_CREDENTIALS")
    request_id = result["RequestId"]
    if not re.fullmatch(r"[A-Za-z0-9-]{8,80}", request_id):
        raise ProbeError("INVALID_REQUEST_ID")
    receipt = {"status": "STS_EXCHANGE_OK", "requestId": request_id, "expiration": expiration.isoformat()}
    return (receipt, credentials) if with_credentials else receipt


def main():
    if sys.argv[1:] == ["serve"]:
        HTTPServer(("0.0.0.0", 8080), HealthHandler).serve_forever()
        return
    if sys.argv[1:] != ["exchange"]:
        print("usage: python3 probe.py serve|exchange", file=sys.stderr)
        sys.exit(2)
    try:
        print(json.dumps(exchange()), flush=True)
    except ProbeError as e:
        print(json.dumps({"status": str(e)}), file=sys.stderr, flush=True)
        sys.exit(1)
    except Exception:
        print('{"status":"PROBE_INPUT_OR_TRANSPORT_ERROR"}', file=sys.stderr, flush=True)
        sys.exit(1)


if __name__ == "__main__":
    main()
