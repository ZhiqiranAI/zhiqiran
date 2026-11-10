"""Exercise the actual ZIP entry point using a synthetic OSS and STS transport."""

import contextlib
import io
import json
import sys
import time
from email.message import Message
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from zipfile import ZipFile

NONCE = "1" * 32
CREDS = {"AccessKeyId": "synthetic", "AccessKeySecret": "local-test", "SecurityToken": "synthetic-token"}


class FakeOss:
    def __init__(self, probe):
        self.probe = probe
        self.objects = {}
        self.requests = []
        self.role = None
        self.version_status = ""
        self.drop_put_response = False

    def open(self, req, timeout):
        url = urlsplit(req.full_url)
        assert url.scheme == "https" and url.netloc == self.probe.HOST and timeout == 8
        method = req.get_method()
        key = url.path[1:]
        headers = {k.lower(): v for k, v in req.header_items()}
        identity = self.role if "authorization" in headers else "anonymous"
        self.requests.append((identity, method, key or "?versioning"))
        if identity != "anonymous":
            assert headers["x-oss-security-token"] == CREDS["SecurityToken"]
            assert headers["authorization"].startswith("OSS4-HMAC-SHA256 ")
        else:
            assert "x-oss-security-token" not in headers

        if url.query == "versioning":
            assert identity == "operator" and method == "GET" and not key
            return self.response(req, 200, f"<VersioningConfiguration>{self.version_status}</VersioningConfiguration>".encode())
        assert not url.query and key in (self.probe.FIXTURE, self.probe.CANARY)
        if identity == "anonymous" or (identity == "reader" and key == self.probe.CANARY):
            return self.response(req, 403, b"<Error><Code>AccessDenied</Code></Error>")
        if method == "PUT":
            assert identity == "operator" and headers["x-oss-forbid-overwrite"] == "true"
            assert headers["content-md5"] and key not in self.objects
            self.objects[key] = (req.data, headers[self.probe.MARKER])
            if self.drop_put_response:
                raise URLError("simulated lost PUT response")
            return self.response(req, 200)
        if key not in self.objects:
            return self.response(req, 404, b"" if method == "HEAD" else b"<Error><Code>NoSuchKey</Code></Error>")
        if method == "DELETE":
            assert identity == "operator"
            del self.objects[key]
            return self.response(req, 204)
        data, marker = self.objects[key]
        meta = {"Content-Length": str(len(data)), self.probe.MARKER: marker}
        if method == "HEAD":
            return self.response(req, 200, headers=meta)
        assert method == "GET"
        if headers.get("range") == "bytes=0-5":
            meta.update({"Content-Length": "6", "Content-Range": f"bytes 0-5/{len(data)}"})
            return self.response(req, 206, data[:6], meta)
        return self.response(req, 200, data, meta)

    @staticmethod
    def response(req, code, data=b"", headers=None):
        message = Message()
        for key, value in {"x-oss-request-id": "mock-12345678", **(headers or {})}.items():
            message[key] = value
        stream = io.BytesIO(data)
        if code >= 400:
            raise HTTPError(req.full_url, code, "synthetic response", message, stream)
        stream.code = code
        stream.headers = message
        return stream


def check(directory):
    with ZipFile(directory / "oss-reader.review.zip") as reader_zip, ZipFile(directory / "oss-operator.review.zip") as operator_zip:
        assert reader_zip.testzip() is None and operator_zip.testzip() is None
        operator = json.loads(operator_zip.read("target.json"))
        with TemporaryDirectory() as work:
            reader_zip.extractall(work)
            sys.path.insert(0, work)
            import oss_probe as probe
            sys.path.pop(0)
            reader = probe.EXPECTED
            check_cases(probe, reader, operator)


def check_cases(probe, reader, operator):
    # OSS documentation's published canonical request digest for its PUT example.
    headers = {"content-disposition": "attachment", "content-length": "3", "content-md5": "ICy5YqxZB1uWSwcVLSNLcA==",
               "content-type": "text/plain", "x-oss-date": "20250411T064124Z", "x-oss-content-sha256": "UNSIGNED-PAYLOAD"}
    with patch.object(probe, "sha256", wraps=probe.sha256) as digest:
        probe.authorization("PUT", "/examplebucket/exampleobject", "", headers, CREDS, "cn-hangzhou",
                            ("content-disposition", "content-length"))
        assert probe.sha256(digest.call_args_list[0].args[0]) == "c46d96390bdbc2d739ac9363293ae9d710b14e48081fcb22cd8ad54b63136eca"

    fake = FakeOss(probe)

    def run(phase, role="operator", *, live=True, duration=500):
        fake.role = role
        argv = ["oss_probe.py", phase, "--nonce", NONCE, "--until", str(int(time.time()) + duration)]
        if live:
            argv.append("--live")
        log = io.StringIO()
        with (contextlib.redirect_stdout(log), patch.object(sys, "argv", argv),
              patch.object(probe, "EXPECTED", reader if role == "reader" else operator),
              patch.object(probe, "build_opener", return_value=fake),
              patch.object(probe, "exchange", return_value=({"status": "STS_EXCHANGE_OK"}, CREDS)) as sts):
            result = probe.main()
        text = log.getvalue()
        assert all(value not in text for value in CREDS.values())
        return result, text, sts.call_count

    assert run("seed", live=False)[2] == 0 and not fake.requests
    assert run("seed", role="reader")[2] == 0 and not fake.requests
    assert run("seed", duration=170)[2] == 0 and not fake.requests
    assert run("seed", duration=550)[2] == 0 and not fake.requests
    fake.version_status = "<Status>Enabled</Status>"
    assert "BUCKET_HAS_VERSIONING" in run("seed")[1] and len(fake.requests) == 1
    fake.version_status = ""
    fake.objects[probe.CANARY] = (b"foreign", "foreign")
    assert "KEY_NOT_CONFIRMED_EMPTY" in run("seed")[1] and not any(r[1] == "PUT" for r in fake.requests)
    assert "OBJECT_OWNER_UNCONFIRMED" in run("cleanup")[1] and probe.CANARY in fake.objects
    fake.objects.clear()
    fake.drop_put_response = True
    assert "OUTCOME_UNKNOWN" in run("seed")[1] and len(fake.objects) == 1
    assert run("cleanup")[0] == 0 and run("verify")[0] == 0
    fake.drop_put_response = False
    fake.requests.clear()
    assert run("seed")[0] == 0 and len(fake.objects) == 2
    result, read_log, count = run("read", role="reader")
    assert result == 0 and count == 1 and '"status": 206' in read_log and read_log.count("AccessDenied") == 2
    assert run("cleanup")[0] == 0 and not fake.objects
    result, verification, count = run("verify")
    assert result == 0 and count == 1 and verification.count("NoSuchKey") == 2
    assert len(fake.requests) == 20
    assert {r[2] for r in fake.requests if r[1] == "DELETE"} == {probe.FIXTURE, probe.CANARY}
    print("PASS_OFFLINE_OSS_REVIEW: V4 canonical vector; 20 synthetic requests; role/window guards; no overwrite; "
          "Range/denial; unknown write reconciliation; exact cleanup; fresh verification")


if __name__ == "__main__":
    check(Path(sys.argv[1]))
